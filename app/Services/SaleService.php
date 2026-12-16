<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\Income;
use App\Models\InventoryItem;
use App\Models\Sale;
use App\Models\SalePayment;
use App\Support\CodeGenerator;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class SaleService
{
    public function __construct(private InventoryService $inventory)
    {
    }
    /**
     * Registra un recibo de venta (directa o bajo pedido).
     *
     * $data = [
     *   'customer_name' => string,
     *   'type'          => 'direct'|'order',
     *   'method'        => 'efectivo'|...,
     *   'sold_at'       => 'Y-m-d',
     *   'received'      => int   // valor recibido ahora (pago completo o anticipo)
     *   'items'         => [ ['inventory_item_id'=>, 'quantity'=>, 'design_id'=>?, 'unit_price'=>?], ... ]
     * ]
     *
     * @return array{sale: Sale, change: int}  change = cambio a devolver al cliente
     */
    public function create(array $data, ?int $userId = null): array
    {
        $type = $data['type'];
        $received = (int) ($data['received'] ?? 0);

        if (! in_array($type, [Sale::DIRECT, Sale::ORDER], true)) {
            throw new InvalidArgumentException('Tipo de venta inválido.');
        }
        if (empty($data['items'])) {
            throw new InvalidArgumentException('El recibo debe tener al menos un artículo.');
        }

        return DB::transaction(function () use ($data, $type, $received, $userId) {
            $customer = Customer::firstOrCreate(['name' => trim($data['customer_name'])]);

            $sale = Sale::create([
                'code' => CodeGenerator::for('sale'),
                'type' => $type,
                'customer_id' => $customer->id,
                'sold_at' => $data['sold_at'],
                'total' => 0,
                'user_id' => $userId,
            ]);

            $total = 0;

            foreach ($data['items'] as $line) {
                $stockItem = InventoryItem::with('product')->findOrFail($line['inventory_item_id']);
                $quantity = (int) $line['quantity'];

                if ($quantity <= 0) {
                    throw new InvalidArgumentException('La cantidad debe ser mayor que cero.');
                }
                if ($type === Sale::ORDER && empty($line['design_id'])) {
                    throw new InvalidArgumentException('Los pedidos requieren el diseño de cada artículo.');
                }

                $unitPrice = (int) ($line['unit_price'] ?? $stockItem->product->price);
                $subtotal = $unitPrice * $quantity;
                $total += $subtotal;

               if ($type === Sale::ORDER) {
                    $deducted = $this->inventory->deductAvailable($stockItem->id, $quantity, $sale, $userId);
                } else {
                    $this->inventory->deductForSale($stockItem->id, $quantity, $sale, $userId);
                    $deducted = $quantity;
                }

                $sale->items()->create([
                    'inventory_item_id' => $stockItem->id,
                    'design_id' => $line['design_id'] ?? null,
                    'quantity' => $quantity,
                    'to_order_quantity' => $quantity - $deducted,
                    'unit_price' => $unitPrice,
                    'subtotal' => $subtotal,
                ]);
            }

            $sale->update(['total' => $total]);

            if ($type === Sale::DIRECT && $received < $total) {
                throw new InvalidArgumentException('Una venta directa debe pagarse completa.');
            }

            $change = 0;
            if ($received > 0) {
                $result = $this->addPayment($sale, $received, $data['method'], $data['sold_at'], $userId, 'Venta');
                $change = $result['change'];
            }

            return ['sale' => $sale->fresh(['customer', 'items']), 'change' => $change];
        });
    }

    /**
     * Registra un pago o abono. Aplica solo hasta el saldo pendiente;
     * lo que sobre se devuelve como cambio. Crea el ingreso automáticamente.
     *
     * @return array{payment: SalePayment, change: int}
     */
    public function addPayment(
        Sale $sale,
        int $received,
        string $method,
        string $paidAt,
        ?int $userId = null,
        string $label = 'Abono'
    ): array {
        if ($sale->canceled_at) {
            throw new InvalidArgumentException('No se puede abonar a una venta anulada.');
        }
        if ($received <= 0) {
            throw new InvalidArgumentException('El valor recibido debe ser mayor que cero.');
        }

        return DB::transaction(function () use ($sale, $received, $method, $paidAt, $userId, $label) {
            $balance = $sale->balance;

            if ($balance <= 0) {
                throw new InvalidArgumentException('La venta ya está pagada.');
            }

            $applied = min($received, $balance);

            $payment = $sale->payments()->create([
                'amount' => $applied,
                'method' => $method,
                'paid_at' => $paidAt,
                'user_id' => $userId,
            ]);

            Income::create([
                'concept' => "{$label} {$sale->code}",
                'amount' => $applied,
                'date' => $paidAt,
                'sale_payment_id' => $payment->id,
                'user_id' => $userId,
            ]);

            return ['payment' => $payment, 'change' => $received - $applied];
        });
    }

    public function cancel(Sale $sale, ?int $userId = null): Sale
    {
        if ($sale->canceled_at) {
            throw new InvalidArgumentException('La venta ya está anulada.');
        }

        return DB::transaction(function () use ($sale, $userId) {
            foreach ($sale->items as $item) {
                $toRestore = $item->quantity - $item->to_order_quantity;

                if ($toRestore > 0) {
                    $this->inventory->restoreForSale($item->inventory_item_id, $toRestore, $sale, $userId);
                }
            }

            $now = now();
            $paymentIds = $sale->payments()->whereNull('canceled_at')->pluck('id');

            Income::whereIn('sale_payment_id', $paymentIds)->update(['canceled_at' => $now]);
            $sale->payments()->whereNull('canceled_at')->update(['canceled_at' => $now]);
            $sale->update(['canceled_at' => $now]);

            return $sale->fresh();
        });
    }
}
