<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\Sale;
use Illuminate\Support\Facades\DB;


class InventoryService
{
    
    public function addEntry(InventoryItem $item, int $quantity, ?int $userId = null, ?string $note = null): InventoryMovement
    {
        if ($quantity <= 0) {
            throw new \InvalidArgumentException('La entrada debe ser mayor que cero.');
        }

        return $item->movements()->create([
            'type' => InventoryMovement::ENTRY,
            'quantity' => $quantity,
            'note' => $note,
            'user_id' => $userId,
        ]);
    }

    
    public function deductForSale(int $inventoryItemId, int $quantity, Sale $sale, ?int $userId = null): void
    {
        DB::transaction(function () use ($inventoryItemId, $quantity, $sale, $userId) {
            $item = InventoryItem::with('product')->lockForUpdate()->findOrFail($inventoryItemId);
            $available = $item->stockSummary()['available'];

            if ($quantity > $available) {
                $label = "{$item->product->name} {$item->product->reference} {$item->product->color} talla {$item->size}";
                throw InsufficientStockException::for($label, $available, $quantity);
            }

            $item->movements()->create([
                'type' => InventoryMovement::SALE,
                'quantity' => -$quantity,
                'source_type' => Sale::class,
                'source_id' => $sale->id,
                'user_id' => $userId,
            ]);
        });
    }
     public function deductAvailable(int $inventoryItemId, int $quantity, Sale $sale, ?int $userId = null): int
    {
        return DB::transaction(function () use ($inventoryItemId, $quantity, $sale, $userId) {
            $item = InventoryItem::lockForUpdate()->findOrFail($inventoryItemId);
            $deduct = min($quantity, max($item->stockSummary()['available'], 0));

            if ($deduct > 0) {
                $item->movements()->create([
                    'type' => InventoryMovement::SALE,
                    'quantity' => -$deduct,
                    'source_type' => Sale::class,
                    'source_id' => $sale->id,
                    'user_id' => $userId,
                ]);
            }

            return $deduct;
        });
    }
    
    public function restoreForSale(int $inventoryItemId, int $quantity, Sale $sale, ?int $userId = null): void
    {
        InventoryItem::findOrFail($inventoryItemId)->movements()->create([
            'type' => InventoryMovement::SALE_CANCELED,
            'quantity' => $quantity,
            'source_type' => Sale::class,
            'source_id' => $sale->id,
            'note' => "Anulación {$sale->code}",
            'user_id' => $userId,
        ]);
    }
}
