<?php

use App\Http\Controllers\InventoryController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ReceiptController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\OrderManagementController;
use App\Http\Controllers\FinanceController;
use App\Http\Controllers\DashboardController;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth'])->group(function () {

    //Dashboard
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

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
    Route::post('pedidos/{sale}/entregar', [OrderManagementController::class, 'deliver'])->name('orders.deliver');
    Route::post('ventas/{sale}/anular', [OrderManagementController::class, 'cancel'])->name('sales.cancel');

    // Gestión Financiera: Ingresos, Egresos y Pagos
    foreach (['ingresos', 'egresos', 'pagos'] as $kind) {
        Route::get($kind, [FinanceController::class, 'index'])->defaults('kind', $kind)->name("finance.$kind.index");
        Route::post($kind, [FinanceController::class, 'store'])->defaults('kind', $kind)->name("finance.$kind.store");
        Route::put("$kind/{id}", [FinanceController::class, 'update'])->defaults('kind', $kind)->name("finance.$kind.update");
        Route::post("$kind/{id}/anular", [FinanceController::class, 'cancel'])->defaults('kind', $kind)->name("finance.$kind.cancel");
    }

    // Módulo Recibo de Compras
    Route::get('/recibo-compras', [ReceiptController::class, 'create'])->name('recibo-compras');
    Route::post('/recibo-compras', [ReceiptController::class, 'store'])->name('recibo-compras.store');

});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
