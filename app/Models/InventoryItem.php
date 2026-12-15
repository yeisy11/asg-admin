<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Producto + talla. Entradas, vendidos y disponibles NO se guardan:
 * se calculan desde inventory_movements.
 *
 * Disponibles = inicial + entradas + ajustes - vendidos
 */
class InventoryItem extends Model
{
    protected $fillable = ['product_id', 'size', 'initial_stock'];

    protected $casts = ['initial_stock' => 'integer'];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function movements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class);
    }

    /** Agrega entries_total, sold_total y adjust_total a cada fila (para listados). */
    public function scopeWithStock(Builder $query): Builder
    {
        $sum = fn (array $types) => InventoryMovement::query()
            ->selectRaw('COALESCE(SUM(quantity), 0)')
            ->whereColumn('inventory_movements.inventory_item_id', 'inventory_items.id')
            ->whereIn('type', $types);

        return $query
            ->select('inventory_items.*')
            ->addSelect([
                'entries_total' => $sum([InventoryMovement::ENTRY]),
                'sold_total'    => $sum([InventoryMovement::SALE, InventoryMovement::SALE_CANCELED]),
                'adjust_total'  => $sum([InventoryMovement::ADJUSTMENT]),
            ]);
    }

    /** @return array{initial:int, entries:int, sold:int, available:int} */
    public function stockSummary(): array
    {
        $totals = $this->movements()
            ->selectRaw('type, COALESCE(SUM(quantity), 0) as total')
            ->groupBy('type')
            ->pluck('total', 'type');

        $entries = (int) ($totals[InventoryMovement::ENTRY] ?? 0);
        $adjust  = (int) ($totals[InventoryMovement::ADJUSTMENT] ?? 0);
        // las ventas se guardan en negativo; la anulación las devuelve en positivo
        $sold    = -((int) ($totals[InventoryMovement::SALE] ?? 0) + (int) ($totals[InventoryMovement::SALE_CANCELED] ?? 0));

        return [
            'initial'   => $this->initial_stock,
            'entries'   => $entries,
            'sold'      => $sold,
            'available' => $this->initial_stock + $entries + $adjust - $sold,
        ];
    }

    /** Disponibles: usa withStock() si está, si no consulta. */
    public function getAvailableAttribute(): int
    {
        if (array_key_exists('entries_total', $this->attributes)) {
            return $this->initial_stock
                + (int) $this->attributes['entries_total']
                + (int) $this->attributes['adjust_total']
                + (int) $this->attributes['sold_total'];   // sold_total ya viene en negativo
        }

        return $this->stockSummary()['available'];
    }

    /** disponible | stock_bajo | agotado */
    public function getStatusAttribute(): string
    {
        $available = $this->available;

        return match (true) {
            $available <= 0 => 'agotado',
            $available <= config('asg.low_stock_threshold') => 'stock_bajo',
            default => 'disponible',
        };
    }
}
