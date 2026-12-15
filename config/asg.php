<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Códigos consecutivos
    |--------------------------------------------------------------------------
    | clave => [prefijo, ceros de relleno]. Ej.: product => ASG001, income => IN0001
    */
    'codes' => [
        'product'  => ['ASG', 3],
        'sale'     => ['P', 3],
        'income'   => ['IN', 4],
        'expense'  => ['EG', 4],
        'payment'  => ['PG', 4],
    ],

    /*
    |--------------------------------------------------------------------------
    | Inventario
    |--------------------------------------------------------------------------
    | Con disponibles <= este valor (y > 0) el estado es "Stock bajo".
    */
    'low_stock_threshold' => 1,

    /*
    |--------------------------------------------------------------------------
    | Catálogos simples (AJUSTAR a tu operación real)
    |--------------------------------------------------------------------------
    */
    'payment_methods' => ['efectivo', 'transferencia', 'tarjeta'],

    'sizes' => ['XS', 'S', 'M', 'L', 'XL', 'XXL'],

    // Categorías de egresos (proveedores, estampados...) y de pagos (nómina, arriendo...)
    'expense_categories' => ['proveedores', 'estampados', 'insumos', 'otros'],
    'payment_categories' => ['nomina', 'arriendo', 'servicios', 'otros'],
];
