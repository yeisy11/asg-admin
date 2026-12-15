<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class SalePayment extends Model
{
    protected $fillable = ['sale_id', 'amount', 'method', 'paid_at', 'canceled_at', 'user_id'];

    protected $casts = [
        'amount' => 'integer',
        'paid_at' => 'date',
        'canceled_at' => 'datetime',
    ];

    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    public function income(): HasOne
    {
        return $this->hasOne(Income::class);
    }
}
