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
    'payment_methods' => ['efectivo', 'transferencia'],

    'sizes' => ['S', 'M', 'L'],

  // Categorías de egresos y de pagos: 'clave' => 'Etiqueta que se ve en pantalla'
    'expense_categories' => [
        'proveedores' => 'Proveedores',
        'dtf' => 'DTF',
        'materiales' => 'Materiales',
        'otros' => 'Otros',
    ],
    'payment_categories' => [
        'nomina' => 'Nómina',
        'arriendo' => 'Arriendo',
        'servicios' => 'Servicios',
        'otros' => 'Otros',
    ],
];
