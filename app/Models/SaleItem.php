<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SaleItem extends Model
{
    protected $fillable = ['sale_id', 'inventory_item_id', 'design_id', 'quantity', 'to_order_quantity', 'unit_price', 'subtotal'];
    protected $casts = ['quantity' => 'integer', 'to_order_quantity' => 'integer', 'unit_price' => 'integer', 'subtotal' => 'integer'];
    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    public function inventoryItem(): BelongsTo
    {
        return $this->belongsTo(InventoryItem::class);
    }

    public function design(): BelongsTo
    {
        return $this->belongsTo(Design::class)->withTrashed();
    }
}
