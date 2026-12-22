<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;


class ReiniciarDatos extends Command
{
    protected $signature = 'asg:reiniciar {--force : No pedir confirmación}';

    protected $description = 'Borra todos los datos del negocio y reinicia los consecutivos (conserva los usuarios)';

    /** Tablas que NO se vacían. */
    private const CONSERVAR = [
        'users', 'password_reset_tokens', 'sessions', 'migrations',
        'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs', 'code_sequences',
    ];

    public function handle(): int
    {
         if (app()->isProduction()) {
            $this->error('Este comando no se puede usar en producción.');

            return self::FAILURE;
        }

        if (! $this->option('force') && ! $this->confirm('Esto borra TODAS las ventas, productos, inventario y finanzas. ¿Continuar?')) {
            $this->info('Cancelado. No se borró nada.');

            return self::SUCCESS;
        }

        $tablas = collect(Schema::getTables())
            ->pluck('name')
            ->reject(fn (string $tabla) => in_array($tabla, self::CONSERVAR, true) || str_starts_with($tabla, 'sqlite_'))
            ->values();

        $esSqlite = DB::getDriverName() === 'sqlite';

        Schema::disableForeignKeyConstraints();

        foreach ($tablas as $tabla) {
            if ($esSqlite) {
                DB::table($tabla)->delete();
            } else {
                DB::table($tabla)->truncate();
            }
        }

        if ($esSqlite && DB::selectOne("select name from sqlite_master where name = 'sqlite_sequence'")) {
            DB::table('sqlite_sequence')->whereIn('name', $tablas->all())->delete();
        }

        DB::table('code_sequences')->update(['last_number' => 0]);

        Schema::enableForeignKeyConstraints();

        $this->info('Listo: '.$tablas->count().' tablas vaciadas y consecutivos en cero. Los usuarios se conservaron.');

        return self::SUCCESS;
    }
}