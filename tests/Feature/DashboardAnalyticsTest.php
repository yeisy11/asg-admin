<?php

namespace Tests\Feature;

use App\Models\InventoryItem;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardAnalyticsTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private InventoryItem $black;
    private InventoryItem $white;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        $this->user = User::factory()->create();

        $a = Product::create(['name' => 'Camiseta Hombre', 'reference' => 'Oversize', 'color' => 'Negro', 'price' => 80000]);
        $b = Product::create(['name' => 'Camiseta Hombre', 'reference' => 'Clásica', 'color' => 'Blanco', 'price' => 60000]);

        $this->black = InventoryItem::create(['product_id' => $a->id, 'size' => 'S', 'initial_stock' => 10]);
        $this->white = InventoryItem::create(['product_id' => $b->id, 'size' => 'S', 'initial_stock' => 10]);
    }

    private function sell(InventoryItem $item, int $quantity, string $design, string $type = 'direct', int $received = -1, string $method = 'efectivo', string $date = '2026-12-10'): Sale
    {
        $price = $item->product->price;

        $this->actingAs($this->user)->post('/recibo-compras', [
            'sold_at' => $date,
            'customer_name' => 'Ana Pérez',
            'type' => $type,
            'method' => $method,
            'received' => $received >= 0 ? $received : $price * $quantity,
            'items' => [['inventory_item_id' => $item->id, 'quantity' => $quantity, 'unit_price' => $price, 'design' => $design]],
        ])->assertSessionHasNoErrors();

        return Sale::latest('id')->first();
    }

    public function test_cards_show_the_best_sellers_and_total_units(): void
    {
        $this->sell($this->black, 3, 'La Perla');
        $this->sell($this->white, 1, 'La Perla');
        $this->sell($this->white, 1, 'Tierra Eterna');

        $this->actingAs($this->user)
            ->get('/dashboard?desde=2026-12-01&hasta=2026-12-31')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dashboard')
                ->where('cards.reference.label', 'Oversize')
                ->where('cards.reference.units', 3)
                ->where('cards.design.label', 'La Perla')
                ->where('cards.design.units', 4)
                ->where('cards.color.label', 'Negro')
                ->where('cards.units', 5));
    }

    public function test_period_and_canceled_sales_are_left_out(): void
    {
        $this->sell($this->black, 2, 'La Perla', date: '2026-11-15');
        $canceled = $this->sell($this->white, 4, 'Otro', date: '2026-12-10');
        $this->actingAs($this->user)->post("/ventas/{$canceled->id}/anular");

        $this->actingAs($this->user)
            ->get('/dashboard?desde=2026-12-01&hasta=2026-12-31')
            ->assertInertia(fn ($page) => $page->where('cards.units', 0)->where('cards.reference', null));

        $this->actingAs($this->user)
            ->get('/dashboard?todo=1')
            ->assertInertia(fn ($page) => $page->where('cards.units', 2)->where('cards.reference.label', 'Oversize'));
    }

    public function test_pending_orders_are_those_with_balance_or_shirts_to_order(): void
    {
        $this->sell($this->black, 1, 'La Perla');                                     
        $this->sell($this->black, 1, 'La Perla', 'order', 80000);                     
        $withBalance = $this->sell($this->white, 1, 'Tierra', 'order', 10000);       
        $toOrder = $this->sell($this->white, 12, 'Gran', 'order', 720000);           

        $this->actingAs($this->user)
            ->get('/dashboard?todo=1')
            ->assertInertia(fn ($page) => $page
                ->where('pending.count', 2)
                ->has('pending.rows', 2)
                ->where('pending.rows.0.order', $withBalance->code)
                ->where('pending.rows.0.balance', 50000)
                ->where('pending.rows.1.order', $toOrder->code)
                ->where('pending.rows.1.to_order', 3));
    }

    public function test_delivering_an_order_clears_the_shirts_to_order_but_not_a_debt(): void
    {
        $toOrder = $this->sell($this->white, 12, 'Gran', 'order', 720000);
        $debt = $this->sell($this->black, 12, 'Deuda', 'order', 0, 'sin_abono');

        $this->actingAs($this->user)->post("/pedidos/{$toOrder->id}/entregar")->assertSessionHasNoErrors();
        $this->actingAs($this->user)->post("/pedidos/{$debt->id}/entregar")->assertSessionHasNoErrors();

        $this->assertNotNull($toOrder->fresh()->delivered_at);

        
        $this->actingAs($this->user)
            ->get('/dashboard?todo=1')
            ->assertInertia(fn ($page) => $page
                ->where('pending.count', 1)
                ->where('pending.rows.0.order', $debt->code));

        $this->actingAs($this->user)->post("/pedidos/{$toOrder->id}/entregar")->assertSessionHasErrors('deliver');
    }

    public function test_only_active_orders_can_be_delivered(): void
    {
        $direct = $this->sell($this->black, 1, 'La Perla');
        $this->actingAs($this->user)->post("/pedidos/{$direct->id}/entregar")->assertSessionHasErrors('deliver');

        $order = $this->sell($this->black, 1, 'La Perla', 'order', 0, 'sin_abono');
        $this->actingAs($this->user)->post("/ventas/{$order->id}/anular");
        $this->actingAs($this->user)->post("/pedidos/{$order->id}/entregar")->assertSessionHasErrors('deliver');
    }
}