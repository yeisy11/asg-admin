<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Contadores de códigos consecutivos (ASG001, P001, IN0001...)
        Schema::create('code_sequences', function (Blueprint $table) {
            $table->string('prefix', 10)->primary();
            $table->unsignedInteger('last_number')->default(0);
        });

        foreach (config('asg.codes') as [$prefix]) {
            DB::table('code_sequences')->insert(['prefix' => $prefix, 'last_number' => 0]);
        }

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique();      // ASG001
            $table->string('name');                    // Camiseta Hombre
            $table->string('reference');               // Oversize, Boxy Fit
            $table->string('color');                   // Negro
            $table->unsignedInteger('price');          // COP enteros, sin decimales
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('designs', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();          // Tierra Eterna
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('phone', 30)->nullable();
            $table->string('email')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        // Una fila por producto + talla
        Schema::create('inventory_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('size', 10);
            $table->unsignedInteger('initial_stock')->default(0);
            $table->timestamps();

            $table->unique(['product_id', 'size']);
        });

        // Libro de movimientos: de aquí se CALCULA entradas, vendidos y disponibles
        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('inventory_item_id')->constrained()->restrictOnDelete();
            $table->string('type', 20);                // entrada | venta | anulacion_venta | ajuste
            $table->integer('quantity');               // con signo: venta negativa, entrada positiva
            $table->nullableMorphs('source');          // venta que originó el movimiento
            $table->string('note')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->index(['inventory_item_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('inventory_items');
        Schema::dropIfExists('customers');
        Schema::dropIfExists('designs');
        Schema::dropIfExists('products');
        Schema::dropIfExists('code_sequences');
    }
};
