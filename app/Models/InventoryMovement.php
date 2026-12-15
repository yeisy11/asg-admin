<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class InventoryMovement extends Model
{
    public const ENTRY = 'entrada';
    public const SALE = 'venta';
    public const SALE_CANCELED = 'anulacion_venta';
    public const ADJUSTMENT = 'ajuste';

    protected $fillable = ['inventory_item_id', 'type', 'quantity', 'source_type', 'source_id', 'note', 'user_id'];

    protected $casts = ['quantity' => 'integer'];

    public function inventoryItem(): BelongsTo
    {
        return $this->belongsTo(InventoryItem::class);
    }

    public function source(): MorphTo
    {
        return $this->morphTo();
    }
}
