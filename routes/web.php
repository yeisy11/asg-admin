<?php

use App\Http\Controllers\InventoryController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ReceiptController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\OrderManagementController;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth'])->group(function () {

    Route::get('dashboard', function () {
        return Inertia::render('dashboard');
    })->name('dashboard');

    // Gestión Comercial: Productos
    Route::resource('productos', ProductController::class)
        ->parameters(['productos' => 'product'])
        ->only(['index', 'store', 'update', 'destroy'])
        ->names('products');

    // Gestión Comercial: Inventario
    Route::get('inventario', [InventoryController::class, 'index'])->name('inventory.index');
    Route::post('inventario', [InventoryController::class, 'store'])->name('inventory.store');
    Route::post('inventario/{inventoryItem}/entradas', [InventoryController::class, 'storeEntry'])->name('inventory.entries.store');
    Route::delete('inventario/{inventoryItem}', [InventoryController::class, 'destroy'])->name('inventory.destroy');

    // Gestión de Pedidos: Ventas y Pedidos
    Route::get('ventas', [OrderManagementController::class, 'sales'])->name('sales.index');
    Route::get('pedidos', [OrderManagementController::class, 'orders'])->name('orders.index');
    Route::get('pedidos/imprimir', [OrderManagementController::class, 'print'])->name('orders.print');
    Route::post('pedidos/{sale}/abonos', [OrderManagementController::class, 'storePayment'])->name('orders.payments.store');
    Route::post('ventas/{sale}/anular', [OrderManagementController::class, 'cancel'])->name('sales.cancel');

    // Módulo Recibo de Compras
    Route::get('/recibo-compras', [ReceiptController::class, 'create'])->name('recibo-compras');
    Route::post('/recibo-compras', [ReceiptController::class, 'store'])->name('recibo-compras.store');

});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
