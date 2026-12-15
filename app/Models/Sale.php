<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Sale extends Model
{
    public const DIRECT = 'direct';
    public const ORDER = 'order';

    protected $fillable = ['code', 'type', 'customer_id', 'sold_at', 'total', 'delivered_at', 'canceled_at', 'user_id'];

    protected $casts = [
        'total' => 'integer',
        'sold_at' => 'date',
        'delivered_at' => 'date',
        'canceled_at' => 'datetime',
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    public function items(): HasMany
    {
        return $this->hasMany(SaleItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(SalePayment::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereNull('canceled_at');
    }

    public function scopeOrders(Builder $query): Builder
    {
        return $query->where('type', self::ORDER);
    }

    /** Pedidos aún no entregados: alimenta "Pedidos Pendientes" del dashboard. */
    public function scopePendingOrders(Builder $query): Builder
    {
        return $query->active()->orders()->whereNull('delivered_at');
    }

    /** Agrega paid_total (suma de pagos no anulados) para listados. */
    public function scopeWithPaid(Builder $query): Builder
    {
        return $query->withSum(
            ['payments as paid_total' => fn ($q) => $q->whereNull('canceled_at')],
            'amount'
        );
    }

    public function getPaidTotalAttribute(): int
    {
        if (array_key_exists('paid_total', $this->attributes)) {
            return (int) $this->attributes['paid_total'];
        }

        return (int) $this->payments()->whereNull('canceled_at')->sum('amount');
    }

    public function getBalanceAttribute(): int
    {
        return max(0, $this->total - $this->paid_total);
    }

    /** pagado | pendiente */
    public function getPaymentStatusAttribute(): string
    {
        return $this->balance === 0 ? 'pagado' : 'pendiente';
    }
}
