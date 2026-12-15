<?php

namespace Tests\Feature;

use App\Models\Design;
use App\Models\Income;
use App\Models\InventoryItem;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SalePayment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReceiptTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private InventoryItem $item;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        $this->user = User::factory()->create();

        $product = Product::create([
            'name' => 'Camiseta Hombre',
            'reference' => 'Oversize',
            'color' => 'Negro',
            'price' => 80000,
        ]);

        $this->item = InventoryItem::create(['product_id' => $product->id, 'size' => 'S', 'initial_stock' => 5]);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'sold_at' => '2026-12-04',
            'customer_name' => 'Cliente de prueba',
            'type' => 'direct',
            'method' => 'efectivo',
            'received' => 160000,
            'items' => [
                ['inventory_item_id' => $this->item->id, 'quantity' => 2, 'unit_price' => 80000, 'design' => 'Tierra Eterna'],
            ],
        ], $overrides);
    }

    private function available(): int
    {
        return InventoryItem::withStock()->findOrFail($this->item->id)->available;
    }

    public function test_guests_cannot_open_the_receipt(): void
    {
        $this->get('/recibo-compras')->assertRedirect('/login');
        $this->post('/recibo-compras', $this->payload())->assertRedirect('/login');
    }

    public function test_page_loads(): void
    {
        $this->actingAs($this->user)->get('/recibo-compras')->assertOk();
    }

    public function test_direct_sale_registers_everything(): void
    {
        $this->actingAs($this->user)
            ->post('/recibo-compras', $this->payload())
            ->assertRedirect('/recibo-compras')
            ->assertSessionHas('receipt.code', 'P001')
            ->assertSessionHas('receipt.change', 0);

        $sale = Sale::first();
        $this->assertSame(160000, $sale->total);
        $this->assertSame('direct', $sale->type);
        $this->assertSame(3, $this->available());
        $this->assertSame(1, SalePayment::count());
        $this->assertSame(160000, Income::first()->amount);
    }

    public function test_direct_sale_returns_change(): void
    {
        $this->actingAs($this->user)
            ->post('/recibo-compras', $this->payload(['received' => 200000]))
            ->assertSessionHas('receipt.change', 40000);

        $this->assertSame(160000, Income::first()->amount);
    }

    public function test_underpaid_direct_sale_is_rejected_and_rolled_back(): void
    {
        $this->actingAs($this->user)
            ->post('/recibo-compras', $this->payload(['received' => 100000]))
            ->assertSessionHasErrors('sale');

        $this->assertSame(0, Sale::count());
        $this->assertSame(0, Income::count());
        $this->assertSame(5, $this->available());

        // el consecutivo no se gasta cuando la venta falla
        $this->actingAs($this->user)->post('/recibo-compras', $this->payload())->assertSessionHas('receipt.code', 'P001');
    }

    public function test_cannot_sell_more_than_available(): void
    {
        $payload = $this->payload([
            'received' => 800000,
            'items' => [['inventory_item_id' => $this->item->id, 'quantity' => 10, 'unit_price' => 80000, 'design' => 'Tierra Eterna']],
        ]);

        $this->actingAs($this->user)->post('/recibo-compras', $payload)->assertSessionHasErrors('sale');

        $this->assertSame(0, Sale::count());
        $this->assertSame(5, $this->available());
    }

    public function test_order_with_advance_payment_keeps_a_balance_and_discounts_stock(): void
    {
        $payload = $this->payload([
            'type' => 'order',
            'received' => 50000,
            'items' => [['inventory_item_id' => $this->item->id, 'quantity' => 2, 'unit_price' => 80000, 'design' => 'Tierra Eterna']],
        ]);

        $this->actingAs($this->user)
            ->post('/recibo-compras', $payload)
            ->assertSessionHas('receipt.balance', 110000);

        $sale = Sale::first();
        $this->assertSame('order', $sale->type);
        $this->assertNull($sale->delivered_at);
        $this->assertSame('pendiente', $sale->payment_status);
        $this->assertSame(3, $this->available());
        $this->assertSame('Tierra Eterna', Design::first()->name);
        $this->assertSame(Design::first()->id, $sale->items()->first()->design_id);
    }

    public function test_order_without_design_is_rejected(): void
    {
        $payload = $this->payload([
            'type' => 'order',
            'received' => 0,
            'items' => [['inventory_item_id' => $this->item->id, 'quantity' => 1, 'unit_price' => 80000, 'design' => '']],
        ]);

        $this->actingAs($this->user)->post('/recibo-compras', $payload)->assertSessionHasErrors('items.0.design');

        $this->assertSame(0, Sale::count());
    }

    public function test_required_fields(): void
    {
        $this->actingAs($this->user)
            ->post('/recibo-compras', [])
            ->assertSessionHasErrors(['sold_at', 'customer_name', 'type', 'method', 'received', 'items']);
    }

    public function test_price_defaults_to_the_product_price(): void
    {
        $payload = $this->payload([
            'received' => 80000,
            'items' => [['inventory_item_id' => $this->item->id, 'quantity' => 1, 'design' => 'Tierra Eterna']],
        ]);

        $this->actingAs($this->user)->post('/recibo-compras', $payload)->assertSessionHasNoErrors();

        $this->assertSame(80000, Sale::first()->total);

        
    }

        public function test_direct_sale_also_records_the_design(): void
    {
        $this->actingAs($this->user)->post('/recibo-compras', $this->payload())->assertSessionHasNoErrors();

        $sale = Sale::first();
        $this->assertSame('direct', $sale->type);
        $this->assertSame(Design::first()->id, $sale->items()->first()->design_id);
    }

    public function test_direct_sale_without_design_is_rejected(): void
    {
        $payload = $this->payload([
            'items' => [['inventory_item_id' => $this->item->id, 'quantity' => 2, 'unit_price' => 80000, 'design' => '']],
        ]);

        $this->actingAs($this->user)->post('/recibo-compras', $payload)->assertSessionHasErrors('items.0.design');

        $this->assertSame(0, Sale::count());
    }

    public function test_card_is_no_longer_a_payment_method(): void
    {
        $this->actingAs($this->user)
            ->post('/recibo-compras', $this->payload(['method' => 'tarjeta']))
            ->assertSessionHasErrors('method');

        $this->assertSame(0, Sale::count());
    }

    public function test_order_without_advance_keeps_the_full_balance(): void
    {
        $payload = $this->payload(['type' => 'order', 'method' => 'sin_abono', 'received' => 99999]);

        $this->actingAs($this->user)
            ->post('/recibo-compras', $payload)
            ->assertSessionHas('receipt.balance', 160000);

        $this->assertSame(0, SalePayment::count());
        $this->assertSame(0, Income::count());
        $this->assertSame(3, $this->available());
    }

    public function test_no_advance_option_is_rejected_for_direct_sales(): void
    {
        $this->actingAs($this->user)
            ->post('/recibo-compras', $this->payload(['method' => 'sin_abono']))
            ->assertSessionHasErrors('method');

        $this->assertSame(0, Sale::count());
        $this->assertSame(5, $this->available());
    }
}
