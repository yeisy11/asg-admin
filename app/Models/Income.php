<?php

namespace App\Models;

use App\Support\CodeGenerator;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Income extends Model
{
    protected $fillable = ['code', 'concept', 'amount', 'date', 'sale_payment_id', 'canceled_at', 'user_id'];

    protected $casts = [
        'amount' => 'integer',
        'date' => 'date',
        'canceled_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (Income $income) {
            $income->code ??= CodeGenerator::for('income');
        });
    }

    public function salePayment(): BelongsTo
    {
        return $this->belongsTo(SalePayment::class);
    }
}
