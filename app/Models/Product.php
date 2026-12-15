<?php

namespace App\Models;

use App\Support\CodeGenerator;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = ['code', 'name', 'reference', 'color', 'price'];

    protected $casts = ['price' => 'integer'];

    protected static function booted(): void
    {
        static::creating(function (Product $product) {
            $product->code ??= CodeGenerator::for('product');
        });
    }

    public function inventoryItems(): HasMany
    {
        return $this->hasMany(InventoryItem::class);
    }
}
