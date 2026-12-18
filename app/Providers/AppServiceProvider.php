<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
       
        ResetPassword::toMailUsing(function (object $notifiable, string $token) {
            $url = url(route('password.reset', [
                'token' => $token,
                'email' => $notifiable->getEmailForPasswordReset(),
            ], false));

            $minutes = config('auth.passwords.'.config('auth.defaults.passwords').'.expire');

            return (new MailMessage)
                ->subject('Restablecer contraseña · ArtStarGang')
                ->greeting('Hola')
                ->line('Recibiste este correo porque se pidió restablecer la contraseña del panel de ArtStarGang.')
                ->action('Restablecer contraseña', $url)
                ->line("Este enlace vence en {$minutes} minutos.")
                ->line('Si no fuiste tú, no tienes que hacer nada: tu contraseña sigue igual.')
                ->salutation('ArtStarGang');
        });
    }
}