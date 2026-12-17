<?php

namespace App\Http\Controllers;

use App\Models\Sale;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    private const PENDING_LIMIT = 50;

    public function index(Request $request): Response
    {
        $request->validate([
            'desde' => ['nullable', 'date_format:Y-m-d'],
            'hasta' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $all = $request->boolean('todo');
        $from = $all ? null : ($request->query('desde') ?: now()->startOfMonth()->toDateString());
        $to = $all ? null : ($request->query('hasta') ?: now()->endOfMonth()->toDateString());

        
        $items = fn (): QueryBuilder => DB::table('sale_items')
            ->join('sales', 'sales.id', '=', 'sale_items.sale_id')
            ->join('inventory_items', 'inventory_items.id', '=', 'sale_items.inventory_item_id')
            ->join('products', 'products.id', '=', 'inventory_items.product_id')
            ->whereNull('sales.canceled_at')
            ->when($from, fn ($q, $v) => $q->whereDate('sales.sold_at', '>=', $v))
            ->when($to, fn ($q, $v) => $q->whereDate('sales.sold_at', '<=', $v));

        
        $top = function (string $column, bool $withDesigns = false) use ($items) {
            $row = $items()
                ->when($withDesigns, fn ($q) => $q->join('designs', 'designs.id', '=', 'sale_items.design_id'))
                ->selectRaw("{$column} as label, SUM(sale_items.quantity) as units")
                ->groupBy($column)
                ->orderByDesc('units')
                ->orderBy($column)
                ->first();

            return $row ? ['label' => $row->label, 'units' => (int) $row->units] : null;
        };

        return Inertia::render('dashboard', [
            'filters' => ['desde' => $from ?? '', 'hasta' => $to ?? '', 'todo' => $all],
            'cards' => [
                'reference' => $top('products.reference'),
                'design' => $top('designs.name', true),
                'color' => $top('products.color'),
                'units' => (int) $items()->sum('sale_items.quantity'),
            ],
            'pending' => $this->pending(),
        ]);
    }

    private function pending(): array
    {
        $query = fn () => Sale::query()
            ->active()
            ->orders()
            ->where(function ($q) {
                $q->whereRaw('sales.total > COALESCE((SELECT SUM(sp.amount) FROM sale_payments sp WHERE sp.sale_id = sales.id AND sp.canceled_at IS NULL), 0)')
                    ->orWhere(function ($q) {
                        $q->whereNull('sales.delivered_at')
                            ->whereExists(fn ($e) => $e->select(DB::raw(1))
                                ->from('sale_items as si')
                                ->whereColumn('si.sale_id', 'sales.id')
                                ->where('si.to_order_quantity', '>', 0));
                    });
            });

        $sales = $query()
            ->withPaid()
            ->with(['customer', 'items.inventoryItem.product', 'items.design'])
            ->orderBy('sold_at')
            ->orderBy('id')
            ->limit(self::PENDING_LIMIT)
            ->get();

        $rows = $sales->flatMap(fn (Sale $sale) => $sale->items->values()->map(fn ($item, $index) => [
            'order' => $sale->code,
            'date' => $sale->sold_at->format('Y-m-d'),
            'customer' => $sale->customer->name,
            'reference' => $item->inventoryItem->product->reference,
            'design' => $item->design?->name ?? '—',
            'color' => $item->inventoryItem->product->color,
            'balance' => $index === 0 ? $sale->balance : null,
            'to_order' => $item->to_order_quantity,
        ]))->values();

        return [
            'rows' => $rows,
            'count' => $query()->count(),
            'shown' => $sales->count(),
        ];
    }
}