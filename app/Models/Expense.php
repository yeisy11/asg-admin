<?php

namespace App\Models;

use App\Support\CodeGenerator;
use Illuminate\Database\Eloquent\Model;

class Expense extends Model
{
    protected $fillable = ['code', 'concept', 'category', 'amount', 'date', 'canceled_at', 'user_id'];

    protected $casts = [
        'amount' => 'integer',
        'date' => 'date',
        'canceled_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (Expense $expense) {
            $expense->code ??= CodeGenerator::for('expense');
        });
    }
}
