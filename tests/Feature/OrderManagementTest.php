<?php

namespace Tests\Feature;

use App\Models\Income;
use App\Models\InventoryItem;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderManagementTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private InventoryItem $item;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        $this->user = User::factory()->create();

        $product = Product::create(['name' => 'Camiseta Hombre', 'reference' => 'Oversize', 'color' => 'Negro', 'price' => 80000]);
        $this->item = InventoryItem::create(['product_id' => $product->id, 'size' => 'S', 'initial_stock' => 5]);
    }

    private function sell(string $type, int $quantity, int $received, string $method = 'efectivo'): Sale
    {
        $this->actingAs($this->user)->post('/recibo-compras', [
            'sold_at' => '2026-12-16',
            'customer_name' => 'Ana Pérez',
            'type' => $type,
            'method' => $method,
            'received' => $received,
            'items' => [['inventory_item_id' => $this->item->id, 'quantity' => $quantity, 'unit_price' => 80000, 'design' => 'La Perla']],
        ])->assertSessionHasNoErrors();

        return Sale::latest('id')->first();
    }

    public function test_guests_are_redirected(): void
    {
        $this->get('/ventas')->assertRedirect('/login');
        $this->get('/pedidos')->assertRedirect('/login');
    }

    public function test_sales_tab_lists_everything_and_orders_tab_only_orders(): void
    {
        $this->sell('direct', 1, 80000);
        $this->sell('order', 1, 0, 'sin_abono');

        $this->actingAs($this->user)->get('/ventas?search=Ana')->assertOk();
        $this->actingAs($this->user)->get('/pedidos')->assertOk();
    }

    public function test_abono_reduces_the_balance_and_creates_an_income(): void
    {
        $sale = $this->sell('order', 2, 50000);
        $this->assertSame(110000, $sale->balance);

        $this->actingAs($this->user)
            ->post("/pedidos/{$sale->id}/abonos", ['amount' => 60000, 'method' => 'transferencia'])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('payment.balance', 50000);

        $this->assertSame(2, Income::count());
        $this->assertSame(50000, $sale->fresh()->balance);
    }

    public function test_abono_above_the_balance_is_capped_and_returns_change(): void
    {
        $sale = $this->sell('order', 1, 0, 'sin_abono');

        $this->actingAs($this->user)
            ->post("/pedidos/{$sale->id}/abonos", ['amount' => 100000, 'method' => 'efectivo'])
            ->assertSessionHas('payment.change', 20000)
            ->assertSessionHas('payment.balance', 0);

        $this->assertSame('pagado', $sale->fresh()->payment_status);
    }

    public function test_abono_validations_and_direct_sales_are_rejected(): void
    {
        $order = $this->sell('order', 1, 0, 'sin_abono');
        $direct = $this->sell('direct', 1, 80000);

        $this->actingAs($this->user)
            ->post("/pedidos/{$order->id}/abonos", ['amount' => 0, 'method' => 'tarjeta'])
            ->assertSessionHasErrors(['amount', 'method']);

        $this->actingAs($this->user)
            ->post("/pedidos/{$direct->id}/abonos", ['amount' => 1000, 'method' => 'efectivo'])
            ->assertSessionHasErrors('amount');
    }

    public function test_cancel_returns_stock_and_voids_the_sale(): void
    {
        $sale = $this->sell('direct', 2, 160000);

        $this->actingAs($this->user)->post("/ventas/{$sale->id}/anular")->assertSessionHasNoErrors();

        $this->assertNotNull($sale->fresh()->canceled_at);
        $this->assertSame(5, InventoryItem::withStock()->find($this->item->id)->available);
        $this->actingAs($this->user)->post("/ventas/{$sale->id}/anular")->assertSessionHasErrors('cancel');
    }

    public function test_print_sheet_lists_orders_in_the_range(): void
    {
        $first = $this->sell('order', 7, 0, 'sin_abono');  
        $second = $this->sell('order', 1, 0, 'sin_abono'); 

        $this->actingAs($this->user)
            ->get('/pedidos/imprimir?desde='.$first->code.'&hasta='.$second->code)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('gestion-pedidos/imprimir')
                ->where('title', 'Producción')
                ->has('rows', 2)
                ->where('rows.0.quantity', 7)
                ->where('rows.0.design', 'La Perla')
                ->where('rows.1.quantity', 1));
    }

        public function test_each_print_sheet_has_only_its_own_columns(): void
    {
        $first = $this->sell('order', 7, 0, 'sin_abono'); 
        $second = $this->sell('order', 1, 0, 'sin_abono'); 
        $range = '?desde='.$first->code.'&hasta='.$second->code;

        $this->actingAs($this->user)->get('/pedidos/imprimir'.$range.'&hoja=dtf')
            ->assertInertia(fn ($page) => $page
                ->where('title', 'DTF')
                ->has('rows', 8) 
                ->has('rows.0', fn ($row) => $row->hasAll(['order', 'article', 'reference', 'color', 'size', 'design', 'quantity'])->missingAll(['customer', 'date', 'to_order']))
                ->where('rows.0.quantity', 1)
                ->where('rows.6.quantity', 1)
                ->where('rows.6.order', $first->code)
                ->where('rows.7.order', $second->code));

        $this->actingAs($this->user)->get('/pedidos/imprimir'.$range.'&hoja=camisetas')
            ->assertInertia(fn ($page) => $page
                ->where('title', 'Camisetas')
                ->has('rows', 2)
                ->has('rows.0', fn ($row) => $row->hasAll(['order', 'article', 'reference', 'color', 'size', 'to_order'])->missingAll(['design', 'quantity', 'customer']))
                ->where('rows.0.to_order', 2)
                ->where('rows.1.to_order', 1));

        $this->actingAs($this->user)->get('/pedidos/imprimir'.$range.'&hoja=produccion')
            ->assertInertia(fn ($page) => $page
                ->where('title', 'Producción')
                ->has('rows.0', fn ($row) => $row->hasAll(['order', 'date', 'customer', 'article', 'reference', 'color', 'size', 'design', 'quantity'])->missing('to_order')));
    }

    public function test_camisetas_sheet_skips_orders_fully_in_stock(): void
    {
        $inStock = $this->sell('order', 2, 0, 'sin_abono'); 

        $this->actingAs($this->user)->get('/pedidos/imprimir?desde='.$inStock->code.'&hasta='.$inStock->code.'&hoja=camisetas')
            ->assertInertia(fn ($page) => $page->has('rows', 0));
    }

    public function test_print_rejects_an_unknown_sheet(): void
    {
        $sale = $this->sell('order', 1, 0, 'sin_abono');

        $this->actingAs($this->user)->get('/pedidos/imprimir?desde='.$sale->code.'&hasta='.$sale->code.'&hoja=otra')->assertSessionHasErrors('hoja');
    }

    public function test_print_with_unknown_codes_goes_back_to_orders(): void
    {
        $this->actingAs($this->user)->get('/pedidos/imprimir?desde=X1&hasta=X2')->assertRedirect('/pedidos');
    }
}