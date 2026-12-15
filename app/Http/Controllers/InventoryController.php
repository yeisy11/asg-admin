<?php

namespace App\Http\Controllers;

use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\SaleItem;
use App\Services\InventoryService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class InventoryController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $like = '%'.addcslashes($search, '%_\\').'%';

        $items = InventoryItem::query()
            ->with('product')
            ->withStock()
            // Si el producto se eliminó en Productos, su inventario deja de mostrarse.
            ->whereHas('product', fn ($p) => $p->whereNull('products.deleted_at'))
            ->when($search !== '', function ($query) use ($like) {
                $query->where(function ($q) use ($like) {
                    $q->where('inventory_items.size', 'like', $like)
                        ->orWhereHas('product', function ($p) use ($like) {
                            $p->where(function ($x) use ($like) {
                                $x->where('code', 'like', $like)
                                    ->orWhere('name', 'like', $like)
                                    ->orWhere('reference', 'like', $like)
                                    ->orWhere('color', 'like', $like);
                            });
                        });
                });
            })
            ->orderBy('inventory_items.id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (InventoryItem $item) => [
                'id' => $item->id,
                'code' => $item->product->code,
                'name' => $item->product->name,
                'reference' => $item->product->reference,
                'color' => $item->product->color,
                'price' => $item->product->price,
                'size' => $item->size,
                'initial' => $item->initial_stock,
                'entries' => (int) $item->entries_total,
                'sold' => -(int) $item->sold_total, // las ventas se guardan en negativo
                'available' => $item->available,
                'status' => $item->status, // disponible | stock_bajo | agotado
            ]);

        return Inertia::render('inventario/index', [
            'items' => $items,
            'filters' => ['search' => $search],
            'products' => Product::query()
                ->orderBy('id')
                ->get(['id', 'code', 'name', 'reference', 'color', 'price']),
            'sizes' => config('asg.sizes'),
        ]);
    }

    /** Agrega un producto + talla al inventario con su stock inicial. */
    public function store(Request $request): RedirectResponse
    {
        $request->merge(['size' => strtoupper(trim((string) $request->input('size')))]);

        $data = $request->validate([
            'product_id' => ['required', 'integer', Rule::exists('products', 'id')->whereNull('deleted_at')],
            'size' => ['required', Rule::in(config('asg.sizes'))],
            'initial_stock' => ['required', 'integer', 'min:0', 'max:100000'],
        ], [
            'product_id.required' => 'Selecciona un producto.',
            'product_id.exists' => 'El producto seleccionado no existe.',
            'size.required' => 'Selecciona una talla.',
            'size.in' => 'La talla seleccionada no es válida.',
            'initial_stock.required' => 'Indica el stock inicial (puede ser 0).',
            'initial_stock.integer' => 'El stock inicial debe ser un número entero.',
            'initial_stock.min' => 'El stock inicial no puede ser negativo.',
            'initial_stock.max' => 'El stock inicial es demasiado alto.',
        ]);

        $exists = InventoryItem::where('product_id', $data['product_id'])
            ->where('size', $data['size'])
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'size' => 'Ese producto ya tiene esa talla en el inventario. Usa "Entrada" para sumar unidades.',
            ]);
        }

        InventoryItem::create($data);

        return back();
    }

    /** Registra mercancía que llega (campo "Entrada" del modal de edición). */
    public function storeEntry(Request $request, InventoryItem $inventoryItem, InventoryService $inventory): RedirectResponse
    {
        $data = $request->validate([
            'entry' => ['required', 'integer', 'min:1', 'max:100000'],
        ], [
            'entry.required' => 'Indica cuántas unidades entraron.',
            'entry.integer' => 'La entrada debe ser un número entero.',
            'entry.min' => 'La entrada debe ser de al menos 1 unidad.',
            'entry.max' => 'La entrada es demasiado alta.',
        ]);

        $inventory->addEntry($inventoryItem, (int) $data['entry'], $request->user()?->id);

        return back();
    }

    /**
     * Solo se puede eliminar una fila que nunca se vendió. Si ya tiene ventas,
     * se conserva para no romper el historial.
     */
    public function destroy(InventoryItem $inventoryItem): RedirectResponse
    {
        $hasSales = SaleItem::where('inventory_item_id', $inventoryItem->id)->exists()
            || $inventoryItem->movements()
                ->whereIn('type', [InventoryMovement::SALE, InventoryMovement::SALE_CANCELED])
                ->exists();

        if ($hasSales) {
            return back()->withErrors([
                'delete' => 'No se puede eliminar: este artículo ya tiene ventas registradas.',
            ]);
        }

        DB::transaction(function () use ($inventoryItem) {
            $inventoryItem->movements()->delete();
            $inventoryItem->delete();
        });

        return back();
    }
}
