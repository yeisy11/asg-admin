<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Ingresos: automáticos (cada pago de venta) o manuales
        Schema::create('incomes', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique();      // IN0001
            $table->string('concept');
            $table->unsignedInteger('amount');
            $table->date('date');
            $table->foreignId('sale_payment_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->timestamp('canceled_at')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        // Egresos: proveedores, estampados, insumos...
        Schema::create('expenses', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique();      // EG0001
            $table->string('concept');
            $table->string('category', 30);
            $table->unsignedInteger('amount');
            $table->date('date');
            $table->timestamp('canceled_at')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        // Pagos que haces tú: nómina, arriendo, servicios...
        Schema::create('outgoing_payments', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique();      // PG0001
            $table->string('concept');
            $table->string('category', 30);
            $table->unsignedInteger('amount');
            $table->date('date');
            $table->timestamp('canceled_at')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('outgoing_payments');
        Schema::dropIfExists('expenses');
        Schema::dropIfExists('incomes');
    }
};
