<?php

namespace Tests\Feature;

use App\Models\InventoryItem;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use App\Services\SaleService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InventoryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
    }

    private function product(): Product
    {
        return Product::create([
            'name' => 'Camiseta Hombre',
            'reference' => 'Oversize',
            'color' => 'Negro',
            'price' => 80000,
        ]);
    }

    private function stock(InventoryItem $item): InventoryItem
    {
        return InventoryItem::withStock()->findOrFail($item->id);
    }

    public function test_guests_cannot_see_inventory(): void
    {
        $this->get('/inventario')->assertRedirect('/login');
    }

    public function test_adds_a_size_and_rejects_duplicates(): void
    {
        $user = User::factory()->create();
        $product = $this->product();
        $payload = ['product_id' => $product->id, 'size' => 's', 'initial_stock' => 3];

        $this->actingAs($user)->post('/inventario', $payload)->assertSessionHasNoErrors();
        $this->actingAs($user)->post('/inventario', $payload)->assertSessionHasErrors('size');

        $this->assertSame(1, InventoryItem::count());
        $this->assertSame('S', InventoryItem::first()->size);
    }

    public function test_rejects_invalid_size_and_negative_stock(): void
    {
        $product = $this->product();

        $this->actingAs(User::factory()->create())
            ->post('/inventario', ['product_id' => $product->id, 'size' => 'ZZ', 'initial_stock' => -1])
            ->assertSessionHasErrors(['size', 'initial_stock']);
    }

    public function test_entry_increases_available(): void
    {
        $user = User::factory()->create();
        $item = InventoryItem::create(['product_id' => $this->product()->id, 'size' => 'S', 'initial_stock' => 3]);

        $this->actingAs($user)->post("/inventario/{$item->id}/entradas", ['entry' => 5])->assertSessionHasNoErrors();

        $this->assertSame(8, $this->stock($item)->available);
        $this->assertSame(5, (int) $this->stock($item)->entries_total);
    }

    public function test_entry_must_be_positive(): void
    {
        $item = InventoryItem::create(['product_id' => $this->product()->id, 'size' => 'S', 'initial_stock' => 3]);

        $this->actingAs(User::factory()->create())
            ->post("/inventario/{$item->id}/entradas", ['entry' => 0])
            ->assertSessionHasErrors('entry');
    }

    public function test_status_thresholds(): void
    {
        $product = $this->product();

        $low = InventoryItem::create(['product_id' => $product->id, 'size' => 'S', 'initial_stock' => 1]);
        $out = InventoryItem::create(['product_id' => $product->id, 'size' => 'M', 'initial_stock' => 0]);
        $ok = InventoryItem::create(['product_id' => $product->id, 'size' => 'L', 'initial_stock' => 2]);

        $this->assertSame('stock_bajo', $this->stock($low)->status);
        $this->assertSame('agotado', $this->stock($out)->status);
        $this->assertSame('disponible', $this->stock($ok)->status);
    }

    public function test_direct_sale_discounts_stock_and_blocks_delete(): void
    {
        $user = User::factory()->create();
        $item = InventoryItem::create(['product_id' => $this->product()->id, 'size' => 'S', 'initial_stock' => 5]);

        app(SaleService::class)->create([
            'customer_name' => 'Cliente de prueba',
            'type' => Sale::DIRECT,
            'method' => 'efectivo',
            'sold_at' => '2026-12-04',
            'received' => 160000,
            'items' => [['inventory_item_id' => $item->id, 'quantity' => 2]],
        ], $user->id);

        $stock = $this->stock($item);
        $this->assertSame(3, $stock->available);
        $this->assertSame(-2, (int) $stock->sold_total);

        $this->actingAs($user)->delete("/inventario/{$item->id}")->assertSessionHasErrors('delete');
        $this->assertSame(1, InventoryItem::count());
    }

    public function test_never_sold_item_can_be_deleted(): void
    {
        $user = User::factory()->create();
        $item = InventoryItem::create(['product_id' => $this->product()->id, 'size' => 'S', 'initial_stock' => 3]);

        $this->actingAs($user)->post("/inventario/{$item->id}/entradas", ['entry' => 2]);
        $this->actingAs($user)->delete("/inventario/{$item->id}")->assertSessionHasNoErrors();

        $this->assertSame(0, InventoryItem::count());
    }

    public function test_index_loads_with_search(): void
    {
        $user = User::factory()->create();
        InventoryItem::create(['product_id' => $this->product()->id, 'size' => 'S', 'initial_stock' => 3]);

        $this->actingAs($user)->get('/inventario')->assertOk();
        $this->actingAs($user)->get('/inventario?search=Oversize')->assertOk();
    }
}
