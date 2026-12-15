<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Genera códigos consecutivos con prefijo (ASG001, P001, IN0001...).
 * Usa la tabla code_sequences con bloqueo de fila para evitar duplicados
 * si dos registros se crean al mismo tiempo.
 */
class CodeGenerator
{
    public static function for(string $key): string
    {
        [$prefix, $pad] = config("asg.codes.$key");

        return DB::transaction(function () use ($prefix, $pad) {
            $row = DB::table('code_sequences')
                ->where('prefix', $prefix)
                ->lockForUpdate()
                ->first();

            $next = ($row->last_number ?? 0) + 1;

            DB::table('code_sequences')
                ->where('prefix', $prefix)
                ->update(['last_number' => $next]);

            return $prefix . str_pad((string) $next, $pad, '0', STR_PAD_LEFT);
        });
    }

    /**
     * Muestra el próximo código SIN consumirlo (para mostrar el N.º en pantalla).
     * Es una vista previa: el código real se asigna al registrar.
     */
    public static function peek(string $key): string
    {
        [$prefix, $pad] = config("asg.codes.$key");

        $last = (int) DB::table('code_sequences')->where('prefix', $prefix)->value('last_number');

        return $prefix . str_pad((string) ($last + 1), $pad, '0', STR_PAD_LEFT);
    }
}
