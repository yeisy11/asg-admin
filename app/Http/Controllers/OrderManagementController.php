<?php

namespace App\Http\Controllers;
use App\Models\Sale;
use App\Services\SaleService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use InvalidArgumentException;
use Inertia\Inertia;
use Inertia\Response;

/** Gestión de Pedidos: pestañas Ventas y Pedidos, abonos, anulación e impresión. */
class OrderManagementController extends Controller
{
    public function sales(Request $request): Response
    {
        return $this->list($request, 'ventas', Sale::query());
    }

    public function orders(Request $request): Response
    {
        return $this->list($request, 'pedidos', Sale::query()->orders());
    }

    private function list(Request $request, string $tab, Builder $query): Response
    {
        $search = trim((string) $request->query('search', ''));

        $sales = $query
            ->with('customer')
            ->withPaid()
            ->withSum('items as to_order_total', 'to_order_quantity')
            ->when($search !== '', function (Builder $q) use ($search) {
                $q->where(function (Builder $q) use ($search) {
                    $q->where('code', 'like', "%{$search}%")
                        ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"));
                });
            })
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (Sale $sale) => [
                'id' => $sale->id,
                'code' => $sale->code,
                'date' => $sale->sold_at->format('Y-m-d'),
                'customer' => $sale->customer->name,
                'type' => $sale->type,
                'total' => $sale->total,
                'paid' => $sale->paid_total,
                'balance' => $sale->balance,
                'to_order' => (int) $sale->to_order_total,
                'delivered' => $sale->delivered_at !== null,
                'status' => $sale->canceled_at ? 'anulada' : $sale->payment_status,
            ]);

        return Inertia::render('gestion-pedidos/index', [
            'tab' => $tab,
            'sales' => $sales,
            'filters' => ['search' => $search],
            'orderCodes' => Sale::orders()->active()->orderBy('id')->pluck('code'),
            'methods' => config('asg.payment_methods'),
            // Se lee una sola vez: al recargar ya no aparece el aviso.
            'payment' => session()->pull('payment'),
        ]);
    }

    public function storePayment(Request $request, Sale $sale, SaleService $sales): RedirectResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'method' => ['required', Rule::in(config('asg.payment_methods'))],
        ], [
            'amount.required' => 'Indica el valor del abono.',
            'amount.integer' => 'El valor del abono no es válido.',
            'amount.min' => 'El abono debe ser mayor que cero.',
            'method.required' => 'Selecciona el método de pago.',
            'method.in' => 'El método de pago no es válido.',
        ]);

        if ($sale->type !== Sale::ORDER) {
            return back()->withErrors(['amount' => 'Solo los pedidos admiten abonos.']);
        }

        try {
            $result = $sales->addPayment(
                $sale,
                (int) $data['amount'],
                $data['method'],
                now()->toDateString(),
                $request->user()?->id,
            );
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['amount' => $e->getMessage()]);
        }

        return back()->with('payment', [
            'code' => $sale->code,
            'applied' => $result['payment']->amount,
            'change' => $result['change'],
            'balance' => $sale->fresh()->balance,
        ]);
    }
    
    public function deliver(Sale $sale): RedirectResponse
    {
        if ($sale->type !== Sale::ORDER || $sale->canceled_at) {
            return back()->withErrors(['deliver' => 'Solo los pedidos activos se pueden marcar como entregados.']);
        }
        if ($sale->delivered_at) {
            return back()->withErrors(['deliver' => 'El pedido ya está entregado.']);
        }

        $sale->update(['delivered_at' => now()->toDateString()]);

        return back();
    }

    public function cancel(Request $request, Sale $sale, SaleService $sales): RedirectResponse
    {
        try {
            $sales->cancel($sale, $request->user()?->id);
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['cancel' => $e->getMessage()]);
        }

        return back();
    }

    /** Hojas que se pueden imprimir: título y columnas (clave => rótulo) de cada una. */
    private const PRINT_SHEETS = [
        'dtf' => [
            'title' => 'DTF',
            'columns' => ['order' => 'Pedido', 'article' => 'Artículo', 'reference' => 'Referencia', 'color' => 'Color', 'size' => 'Talla', 'design' => 'Diseño', 'quantity' => 'Cant.'],
            'total' => 'quantity',
        ],
        'camisetas' => [
            'title' => 'Camisetas',
            'columns' => ['order' => 'Pedido', 'article' => 'Artículo', 'reference' => 'Referencia', 'color' => 'Color', 'size' => 'Talla', 'to_order' => 'Por pedir'],
            'total' => 'to_order',
        ],
        'produccion' => [
            'title' => 'Producción',
            'columns' => ['order' => 'Pedido', 'date' => 'Fecha', 'customer' => 'Cliente', 'article' => 'Artículo', 'reference' => 'Referencia', 'color' => 'Color', 'size' => 'Talla', 'design' => 'Diseño', 'quantity' => 'Cant.'],
            'total' => 'quantity',
        ],
    ];
    /** Hoja para imprimir los pedidos de un rango (desde / hasta, por número) según el área: DTF, camisetas o producción. */
    public function print(Request $request): Response|RedirectResponse
    {
        $data = $request->validate([
            'desde' => ['required', 'string', 'max:20'],
            'hasta' => ['required', 'string', 'max:20'],
            'hoja' => ['nullable', Rule::in(array_keys(self::PRINT_SHEETS))],
        ]);

        $sheetKey = $data['hoja'] ?? 'produccion';
        $sheet = self::PRINT_SHEETS[$sheetKey];

        $from = Sale::orders()->where('code', $data['desde'])->first();
        $to = Sale::orders()->where('code', $data['hasta'])->first();

        if (! $from || ! $to) {
            return redirect()->route('orders.index');
        }

        [$min, $max] = $from->id <= $to->id ? [$from->id, $to->id] : [$to->id, $from->id];

        $sales = Sale::orders()
            ->active()
            ->whereBetween('id', [$min, $max])
            ->with(['customer', 'items.inventoryItem.product', 'items.design'])
            ->orderBy('id')
            ->get();

        $rows = $sales->flatMap(fn (Sale $sale) => $sale->items->map(fn ($item) => [
            'order' => $sale->code,
            'date' => $sale->sold_at->format('d/m/Y'),
            'customer' => $sale->customer->name,
            'article' => $item->inventoryItem->product->name,
            'reference' => $item->inventoryItem->product->reference,
            'color' => $item->inventoryItem->product->color,
            'size' => $item->inventoryItem->size,
            'design' => $item->design?->name ?? '—',
            'quantity' => $item->quantity,
            'to_order' => $item->to_order_quantity,
        ]));

        
        // La hoja de camisetas solo lleva lo que hay que mandar a pedir.
        if ($sheetKey === 'camisetas') {
            $rows = $rows->filter(fn (array $row) => $row['to_order'] > 0);
        }

        // DTF trata cada camiseta como una pieza independiente: una fila por unidad (Cant. 1).
        // El total del pie de la hoja sigue sumando todas las unidades.
        if ($sheetKey === 'dtf') {
            $rows = $rows->flatMap(fn (array $row) => array_fill(0, max(1, (int) $row['quantity']), array_merge($row, ['quantity' => 1])));
        }

        // Cada hoja recibe únicamente sus columnas, para que no se mezclen datos entre áreas.
        $keys = array_keys($sheet['columns']);
        $rows = $rows->map(fn (array $row) => collect($row)->only($keys)->all())->values();

    
        return Inertia::render('gestion-pedidos/imprimir', [
            'sheet' => $sheetKey,
            'title' => $sheet['title'],
            'columns' => collect($sheet['columns'])->map(fn ($label, $key) => ['key' => $key, 'label' => $label])->values(),
            'totalKey' => $sheet['total'],
            'rows' => $rows,
            'from' => $sales->first()?->code ?? $from->code,
            'to' => $sales->last()?->code ?? $to->code,
            'printedAt' => now()->format('d/m/Y H:i'),
        ]);
    }
}
