<?php

namespace App\Http\Controllers;

use App\Models\Expense;
use App\Models\Income;
use App\Models\OutgoingPayment;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;


class FinanceController extends Controller
{
    public function index(Request $request, string $kind): Response
    {
        $request->validate([
            'desde' => ['nullable', 'date_format:Y-m-d'],
            'hasta' => ['nullable', 'date_format:Y-m-d'],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $model = $this->model($kind);
        [$from, $to] = $this->period($request);
        $search = trim((string) $request->query('search', ''));
        $categories = $this->categories($kind);

        $records = $this->inPeriod($model::query(), $from, $to)
            ->when($search !== '', function (Builder $q) use ($search) {
                $q->where(fn (Builder $q) => $q->where('concept', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
            })
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn ($record) => [
                'id' => $record->id,
                'code' => $record->code,
                'date' => $record->date->format('Y-m-d'),
                'concept' => $record->concept,
                'category' => $kind === 'ingresos' ? null : $record->category,
                'category_label' => $kind === 'ingresos' ? null : ($categories[$record->category] ?? $record->category),
                'amount' => $record->amount,
                'canceled' => $record->canceled_at !== null,
                'automatic' => $kind === 'ingresos' && $record->sale_payment_id !== null,
            ]);

        $total = fn (string $m) => (int) $this->inPeriod($m::query()->whereNull('canceled_at'), $from, $to)->sum('amount');
        $incomes = $total(Income::class);
        $expenses = $total(Expense::class);
        $payments = $total(OutgoingPayment::class);

        return Inertia::render('finanzas/index', [
            'kind' => $kind,
            'records' => $records,
            'filters' => [
                'search' => $search,
                'desde' => $from ?? '',
                'hasta' => $to ?? '',
                'todo' => $request->boolean('todo'),
            ],
            'summary' => [
                'incomes' => $incomes,
                'expenses' => $expenses,
                'payments' => $payments,
                'balance' => $incomes - $expenses - $payments,
            ],
            'categories' => collect($categories)->map(fn ($label, $value) => ['value' => $value, 'label' => $label])->values(),
        ]);
    }

    public function store(Request $request, string $kind): RedirectResponse
    {
        $model = $this->model($kind);

        $model::create($this->validated($request, $kind) + ['user_id' => $request->user()?->id]);

        return back();
    }

    public function update(Request $request, int $id, string $kind): RedirectResponse
    {
        $record = $this->model($kind)::findOrFail($id);

        if ($record->canceled_at) {
            return back()->withErrors(['concept' => 'Un registro anulado no se puede editar.']);
        }
        if ($kind === 'ingresos' && $record->sale_payment_id !== null) {
            return back()->withErrors(['concept' => 'Este ingreso viene de un pago de venta y no se edita aquí.']);
        }

        $record->update($this->validated($request, $kind));

        return back();
    }

    /** Anular: el registro no se borra, queda marcado y deja de sumar. */
    public function cancel(int $id, string $kind): RedirectResponse
    {
        $record = $this->model($kind)::findOrFail($id);

        if ($record->canceled_at) {
            return back()->withErrors(['cancel' => 'El registro ya está anulado.']);
        }
        if ($kind === 'ingresos' && $record->sale_payment_id !== null) {
            return back()->withErrors(['cancel' => 'Este ingreso viene de un pago de venta: se anula anulando la venta en Gestión de Pedidos.']);
        }

        $record->update(['canceled_at' => now()]);

        return back();
    }

    private function validated(Request $request, string $kind): array
    {
        $rules = [
            'date' => ['required', 'date_format:Y-m-d'],
            'concept' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
        ];

        if ($kind !== 'ingresos') {
            $rules['category'] = ['required', Rule::in(array_keys($this->categories($kind)))];
        }

        $data = $request->validate($rules, [
            'date.required' => 'La fecha es obligatoria.',
            'date.date_format' => 'La fecha no es válida.',
            'concept.required' => 'El concepto es obligatorio.',
            'amount.required' => 'El valor es obligatorio.',
            'amount.integer' => 'El valor debe ser un número entero.',
            'amount.min' => 'El valor debe ser mayor que cero.',
            'category.required' => 'Selecciona la categoría.',
            'category.in' => 'La categoría no es válida.',
        ]);

        $data['concept'] = trim($data['concept']);

        return $data;
    }

    private function model(string $kind): string
    {
        return match ($kind) {
            'ingresos' => Income::class,
            'egresos' => Expense::class,
            'pagos' => OutgoingPayment::class,
            default => abort(404),
        };
    }

    private function categories(string $kind): array
    {
        return match ($kind) {
            'egresos' => config('asg.expense_categories'),
            'pagos' => config('asg.payment_categories'),
            default => [],
        };
    }

    /** Sin filtros: mes actual. Con ?todo=1: sin límites de fecha. */
    private function period(Request $request): array
    {
        if ($request->boolean('todo')) {
            return [null, null];
        }

        return [
            $request->query('desde') ?: now()->startOfMonth()->toDateString(),
            $request->query('hasta') ?: now()->endOfMonth()->toDateString(),
        ];
    }

    private function inPeriod(Builder $query, ?string $from, ?string $to): Builder
    {
        return $query
            ->when($from, fn (Builder $q, string $v) => $q->whereDate('date', '>=', $v))
            ->when($to, fn (Builder $q, string $v) => $q->whereDate('date', '<=', $v));
    }
}