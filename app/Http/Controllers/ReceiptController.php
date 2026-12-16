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

class ReceiptController extends Controller{

    private const NO_ADVANCE = 'sin_abono';
    public function create(): Response
    {
        $sizeOrder = array_flip(config('asg.sizes'));

        $items = InventoryItem::query()
            ->withStock()
            ->with('product')
            ->whereHas('product', fn ($p) => $p->whereNull('products.deleted_at'))
            ->orderBy('inventory_items.id')
            ->get();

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
            'method' => ['required', Rule::in([...config('asg.payment_methods'), self::NO_ADVANCE])],
            'received' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.inventory_item_id' => ['required', 'integer', 'exists:inventory_items,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
            'items.*.unit_price' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'items.*.design' => ['required', 'string', 'max:255'],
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
            'items.*.design.required' => 'Indica el diseño de cada artículo.',
        ]);

        $isOrder = $data['type'] === Sale::ORDER;

            if ($data['method'] === self::NO_ADVANCE) {
                if (! $isOrder) {
                    return back()->withErrors(['method' => 'La opción "Sin abono" solo aplica a pedidos.']);
                }
                $data['received'] = 0;
            }

        try {
            $result = DB::transaction(function () use ($data, $isOrder, $sales, $request) {
                $items = collect($data['items'])->map(fn (array $line) => [
                    'inventory_item_id' => $line['inventory_item_id'],
                    'quantity' => $line['quantity'],
                    'unit_price' => $line['unit_price'] ?? null,
                    'design_id' => Design::firstOrCreate(['name' => trim($line['design'])])->id,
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
            'to_order' => (int) $sale->items->sum('to_order_quantity'),
        ]);
    }
}

