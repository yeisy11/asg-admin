<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\Sale;
use Illuminate\Support\Facades\DB;

/**
 * Único punto que escribe movimientos de inventario.
 * Ningún controlador debe modificar el stock directamente.
 */
class InventoryService
{
    /** Registra mercancía que llega (campo "Entrada" del modal de edición). */
    public function addEntry(InventoryItem $item, int $quantity, ?int $userId = null, ?string $note = null): InventoryMovement
    {
        if ($quantity <= 0) {
            throw new \InvalidArgumentException('La entrada debe ser mayor que cero.');
        }

        return $item->movements()->create([
            'type' => InventoryMovement::ENTRY,
            'quantity' => $quantity,
            'note' => $note,
            'user_id' => $userId,
        ]);
    }

    /**
     * Descuenta stock por una venta (directa o bajo pedido).
     * Debe llamarse dentro de una transacción: bloquea la fila para evitar
     * vender dos veces la última unidad.
     */
    public function deductForSale(int $inventoryItemId, int $quantity, Sale $sale, ?int $userId = null): void
    {
        DB::transaction(function () use ($inventoryItemId, $quantity, $sale, $userId) {
            $item = InventoryItem::with('product')->lockForUpdate()->findOrFail($inventoryItemId);
            $available = $item->stockSummary()['available'];

            if ($quantity > $available) {
                $label = "{$item->product->name} {$item->product->reference} {$item->product->color} talla {$item->size}";
                throw InsufficientStockException::for($label, $available, $quantity);
            }

            $item->movements()->create([
                'type' => InventoryMovement::SALE,
                'quantity' => -$quantity,
                'source_type' => Sale::class,
                'source_id' => $sale->id,
                'user_id' => $userId,
            ]);
        });
    }

    /** Devuelve al stock lo vendido cuando se anula una venta. */
    public function restoreForSale(int $inventoryItemId, int $quantity, Sale $sale, ?int $userId = null): void
    {
        InventoryItem::findOrFail($inventoryItemId)->movements()->create([
            'type' => InventoryMovement::SALE_CANCELED,
            'quantity' => $quantity,
            'source_type' => Sale::class,
            'source_id' => $sale->id,
            'note' => "Anulación {$sale->code}",
            'user_id' => $userId,
        ]);
    }
}
