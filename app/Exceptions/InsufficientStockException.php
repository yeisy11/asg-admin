<?php

namespace App\Exceptions;

use RuntimeException;

class InsufficientStockException extends RuntimeException
{
    public static function for(string $label, int $available, int $requested): self
    {
        return new self("Stock insuficiente para {$label}: disponibles {$available}, solicitados {$requested}.");
    }
}
