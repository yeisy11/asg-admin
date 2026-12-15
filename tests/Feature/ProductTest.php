<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Las pruebas no necesitan los archivos compilados de Vite.
        $this->withoutVite();
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Camiseta Hombre',
            'reference' => 'Oversize',
            'color' => 'Negro',
            'price' => '80.000',
        ], $overrides);
    }

    public function test_guests_cannot_see_products(): void
    {
        $this->get('/productos')->assertRedirect('/login');
    }

    public function test_creates_product_with_consecutive_code_and_integer_price(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post('/productos', $this->payload())->assertSessionHasNoErrors();
        $this->actingAs($user)->post('/productos', $this->payload(['reference' => 'Boxy Fit']))->assertSessionHasNoErrors();

        $this->assertSame(['ASG001', 'ASG002'], Product::orderBy('id')->pluck('code')->all());
        $this->assertSame(80000, Product::first()->price);
    }

    public function test_requires_all_fields(): void
    {
        $this->actingAs(User::factory()->create())
            ->post('/productos', [])
            ->assertSessionHasErrors(['name', 'reference', 'color', 'price']);
    }

    public function test_rejects_duplicate_name_reference_color(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post('/productos', $this->payload());
        $this->actingAs($user)->post('/productos', $this->payload())->assertSessionHasErrors('name');

        $this->assertSame(1, Product::count());
    }

    public function test_code_cannot_be_set_from_the_request(): void
    {
        $this->actingAs(User::factory()->create())
            ->post('/productos', $this->payload(['code' => 'HACK999']));

        $this->assertSame('ASG001', Product::first()->code);
    }

    public function test_updates_a_product_keeping_its_code(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->post('/productos', $this->payload());
        $product = Product::first();

        $this->actingAs($user)
            ->put("/productos/{$product->id}", $this->payload(['price' => '90000']))
            ->assertSessionHasNoErrors();

        $product->refresh();
        $this->assertSame(90000, $product->price);
        $this->assertSame('ASG001', $product->code);
    }

    public function test_delete_is_soft_and_search_filters(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->post('/productos', $this->payload());
        $this->actingAs($user)->post('/productos', $this->payload(['name' => 'Buso', 'color' => 'Blanco']));

        $this->actingAs($user)->get('/productos?search=Buso')->assertOk();

        $first = Product::where('name', 'Camiseta Hombre')->first();
        $this->actingAs($user)->delete("/productos/{$first->id}")->assertSessionHasNoErrors();

        $this->assertSoftDeleted('products', ['id' => $first->id]);
        $this->assertSame(1, Product::count());
    }
}
