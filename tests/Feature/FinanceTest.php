<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Expense;
use App\Models\Income;
use App\Models\OutgoingPayment;
use App\Models\Sale;
use App\Models\SalePayment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FinanceTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        $this->user = User::factory()->create();
    }

    public function test_guests_are_redirected(): void
    {
        foreach (['ingresos', 'egresos', 'pagos'] as $kind) {
            $this->get("/$kind")->assertRedirect('/login');
        }
    }

    public function test_the_three_tabs_load(): void
    {
        foreach (['ingresos', 'egresos', 'pagos'] as $kind) {
            $this->actingAs($this->user)->get("/$kind")->assertOk();
        }
    }

    public function test_manual_income_gets_a_consecutive_code(): void
    {
        $this->actingAs($this->user)
            ->post('/ingresos', ['date' => '2026-12-10', 'concept' => 'Aporte de capital', 'amount' => 500000])
            ->assertSessionHasNoErrors();

        $income = Income::first();
        $this->assertSame('IN0001', $income->code);
        $this->assertNull($income->sale_payment_id);
        $this->assertSame(500000, $income->amount);
    }

    public function test_expense_and_payment_require_a_valid_category(): void
    {
        $base = ['date' => '2026-12-10', 'concept' => 'Algo', 'amount' => 1000];

        $this->actingAs($this->user)->post('/egresos', $base)->assertSessionHasErrors('category');
        $this->actingAs($this->user)->post('/egresos', $base + ['category' => 'estampados'])->assertSessionHasErrors('category');
        $this->actingAs($this->user)->post('/pagos', $base + ['category' => 'dtf'])->assertSessionHasErrors('category');

        $this->actingAs($this->user)->post('/egresos', $base + ['category' => 'dtf'])->assertSessionHasNoErrors();
        $this->actingAs($this->user)->post('/pagos', $base + ['category' => 'nomina'])->assertSessionHasNoErrors();

        $this->assertSame('EG0001', Expense::first()->code);
        $this->assertSame('PG0001', OutgoingPayment::first()->code);
    }

    public function test_fields_are_validated(): void
    {
        $this->actingAs($this->user)
            ->post('/ingresos', [])
            ->assertSessionHasErrors(['date', 'concept', 'amount']);

        $this->actingAs($this->user)
            ->post('/ingresos', ['date' => '2026-12-10', 'concept' => 'x', 'amount' => 0])
            ->assertSessionHasErrors('amount');
    }

    public function test_summary_adds_active_records_only_and_computes_the_balance(): void
    {
        $this->actingAs($this->user)->post('/ingresos', ['date' => '2026-12-10', 'concept' => 'Ingreso', 'amount' => 100000]);
        $this->actingAs($this->user)->post('/egresos', ['date' => '2026-12-11', 'concept' => 'DTF', 'category' => 'dtf', 'amount' => 30000]);
        $this->actingAs($this->user)->post('/pagos', ['date' => '2026-12-12', 'concept' => 'Arriendo', 'category' => 'arriendo', 'amount' => 20000]);
        $this->actingAs($this->user)->post('/pagos', ['date' => '2026-12-12', 'concept' => 'Anulado', 'category' => 'otros', 'amount' => 999]);

        $this->actingAs($this->user)->post('/pagos/2/anular')->assertSessionHasNoErrors();

        $this->actingAs($this->user)
            ->get('/ingresos?desde=2026-12-01&hasta=2026-12-31')
            ->assertInertia(fn ($page) => $page
                ->where('summary.incomes', 100000)
                ->where('summary.expenses', 30000)
                ->where('summary.payments', 20000)
                ->where('summary.balance', 50000));

        // Fuera del período no suma.
        $this->actingAs($this->user)
            ->get('/ingresos?desde=2026-11-01&hasta=2026-11-30')
            ->assertInertia(fn ($page) => $page->where('summary.balance', 0));

        $this->actingAs($this->user)
            ->get('/egresos?todo=1')
            ->assertInertia(fn ($page) => $page->where('summary.balance', 50000));
    }

    public function test_manual_records_can_be_edited_and_canceled(): void
    {
        $this->actingAs($this->user)->post('/egresos', ['date' => '2026-12-10', 'concept' => 'Viejo', 'category' => 'otros', 'amount' => 5000]);
        $expense = Expense::first();

        $this->actingAs($this->user)
            ->put("/egresos/{$expense->id}", ['date' => '2026-12-10', 'concept' => 'Nuevo', 'category' => 'materiales', 'amount' => 7000])
            ->assertSessionHasNoErrors();

        $this->assertSame('Nuevo', $expense->fresh()->concept);
        $this->assertSame('materiales', $expense->fresh()->category);

        $this->actingAs($this->user)->post("/egresos/{$expense->id}/anular")->assertSessionHasNoErrors();
        $this->assertNotNull($expense->fresh()->canceled_at);

        // Ya anulado: no se edita ni se anula otra vez.
        $this->actingAs($this->user)
            ->put("/egresos/{$expense->id}", ['date' => '2026-12-10', 'concept' => 'X', 'category' => 'otros', 'amount' => 1])
            ->assertSessionHasErrors('concept');
        $this->actingAs($this->user)->post("/egresos/{$expense->id}/anular")->assertSessionHasErrors('cancel');
    }

    public function test_automatic_incomes_cannot_be_edited_or_canceled_by_hand(): void
    {
        $customer = Customer::create(['name' => 'Ana']);
        $sale = Sale::create(['code' => 'P001', 'type' => 'order', 'customer_id' => $customer->id, 'sold_at' => '2026-12-10', 'total' => 100000]);
        $payment = SalePayment::create(['sale_id' => $sale->id, 'amount' => 50000, 'method' => 'efectivo', 'paid_at' => '2026-12-10']);
        $income = Income::create(['concept' => 'Abono P001', 'amount' => 50000, 'date' => '2026-12-10', 'sale_payment_id' => $payment->id]);

        $this->actingAs($this->user)
            ->put("/ingresos/{$income->id}", ['date' => '2026-12-10', 'concept' => 'X', 'amount' => 1])
            ->assertSessionHasErrors('concept');

        $this->actingAs($this->user)->post("/ingresos/{$income->id}/anular")->assertSessionHasErrors('cancel');
        $this->assertNull($income->fresh()->canceled_at);
    }
}