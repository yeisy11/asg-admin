<?php

namespace App\Http\Controllers;

use App\Exceptions\InsufficientStockException;
use App\Models\Design;
use App\Models\InventoryItem;
use App\Models\Sale;
use App\Services\SaleService;
use App\Support\CodeGenerator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use InvalidArgumentException;
use Inertia\Inertia;
use Inertia\Response;

class ReceiptController extends Controller
{
    public function create(): Response
    {
        $sizeOrder = array_flip(config('asg.sizes'));

        $items = InventoryItem::query()
            ->withStock()
            ->with('product')
            ->whereHas('product', fn ($p) => $p->whereNull('products.deleted_at'))
            ->orderBy('inventory_items.id')
            ->get();

        // Un producto por fila del desplegable, con las tallas que existen en inventario.
        $products = $items
            ->groupBy('product_id')
            ->map(function ($group) use ($sizeOrder) {
                $product = $group->first()->product;

                return [
                    'id' => $product->id,
                    'code' => $product->code,
                    'name' => $product->name,
                    'reference' => $product->reference,
                    'color' => $product->color,
                    'price' => $product->price,
                    'sizes' => $group
                        ->sortBy(fn (InventoryItem $i) => $sizeOrder[$i->size] ?? 99)
                        ->map(fn (InventoryItem $i) => [
                            'inventory_item_id' => $i->id,
                            'size' => $i->size,
                            'available' => $i->available,
                        ])
                        ->values(),
                ];
            })
            ->values();

        return Inertia::render('recibo-compras', [
            'products' => $products,
            'designs' => Design::orderBy('name')->pluck('name'),
            'methods' => config('asg.payment_methods'),
            'nextCode' => CodeGenerator::peek('sale'),
            // Se lee una sola vez: al recargar la página ya no aparece el aviso.
            'receipt' => session()->pull('receipt'),
        ]);
    }

    public function store(Request $request, SaleService $sales): RedirectResponse
    {
        $data = $request->validate([
            'sold_at' => ['required', 'date_format:Y-m-d'],
            'customer_name' => ['required', 'string', 'max:255'],
            'type' => ['required', Rule::in([Sale::DIRECT, Sale::ORDER])],
            'method' => ['required', Rule::in(config('asg.payment_methods'))],
            'received' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.inventory_item_id' => ['required', 'integer', 'exists:inventory_items,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
            'items.*.unit_price' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'items.*.design' => ['required_if:type,order', 'nullable', 'string', 'max:255'],
        ], [
            'sold_at.required' => 'La fecha es obligatoria.',
            'sold_at.date_format' => 'La fecha no es válida.',
            'customer_name.required' => 'El nombre del cliente es obligatorio.',
            'type.required' => 'Selecciona el tipo de venta.',
            'type.in' => 'El tipo de venta no es válido.',
            'method.required' => 'Selecciona el método de pago.',
            'method.in' => 'El método de pago no es válido.',
            'received.required' => 'Indica el valor recibido.',
            'items.required' => 'Agrega al menos un artículo.',
            'items.min' => 'Agrega al menos un artículo.',
            'items.*.inventory_item_id.exists' => 'Uno de los artículos ya no existe en el inventario.',
            'items.*.quantity.min' => 'La cantidad debe ser de al menos 1.',
            'items.*.design.required_if' => 'Los pedidos requieren el diseño de cada artículo.',
        ]);

        $isOrder = $data['type'] === Sale::ORDER;

        try {
            $result = DB::transaction(function () use ($data, $isOrder, $sales, $request) {
                $items = collect($data['items'])->map(fn (array $line) => [
                    'inventory_item_id' => $line['inventory_item_id'],
                    'quantity' => $line['quantity'],
                    'unit_price' => $line['unit_price'] ?? null,
                    // En ventas directas el diseño no aplica; en pedidos se crea si no existe.
                    'design_id' => $isOrder
                        ? Design::firstOrCreate(['name' => trim($line['design'])])->id
                        : null,
                ])->all();

                return $sales->create([
                    'customer_name' => $data['customer_name'],
                    'type' => $data['type'],
                    'method' => $data['method'],
                    'sold_at' => $data['sold_at'],
                    'received' => $data['received'],
                    'items' => $items,
                ], $request->user()?->id);
            });
        } catch (InsufficientStockException|InvalidArgumentException $e) {
            // Todo se revierte: no queda venta, ni descuento de stock, ni consecutivo gastado.
            return back()->withErrors(['sale' => $e->getMessage()]);
        }

        /** @var Sale $sale */
        $sale = $result['sale'];

        return redirect()->route('recibo-compras')->with('receipt', [
            'code' => $sale->code,
            'type' => $sale->type,
            'total' => $sale->total,
            'change' => $result['change'],
            'balance' => $sale->balance,
        ]);
    }
}
