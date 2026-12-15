<?php

namespace App\Models;

use App\Support\CodeGenerator;
use Illuminate\Database\Eloquent\Model;

/** Pagos que hace la marca: nómina, arriendo, servicios... (pestaña "Pagos"). */
class OutgoingPayment extends Model
{
    protected $fillable = ['code', 'concept', 'category', 'amount', 'date', 'canceled_at', 'user_id'];

    protected $casts = [
        'amount' => 'integer',
        'date' => 'date',
        'canceled_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (OutgoingPayment $payment) {
            $payment->code ??= CodeGenerator::for('payment');
        });
    }
}
