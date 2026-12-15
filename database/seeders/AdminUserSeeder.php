<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminUserSeeder extends Seeder
{
    /**
     * Crea el único usuario administrador.
     * Define ADMIN_EMAIL y ADMIN_PASSWORD en tu .env (no dejes la clave en el código).
     */
    public function run(): void
    {
        $email = env('ADMIN_EMAIL');
        $password = env('ADMIN_PASSWORD');

        if (! $email || ! $password) {
            $this->command?->error('Define ADMIN_EMAIL y ADMIN_PASSWORD en el .env antes de ejecutar este seeder.');
            return;
        }

        User::updateOrCreate(
            ['email' => $email],
            ['name' => 'Administrador', 'password' => Hash::make($password)]
        );
    }
}
