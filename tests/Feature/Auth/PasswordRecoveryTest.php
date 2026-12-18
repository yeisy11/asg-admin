<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class PasswordRecoveryTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_reset_email_is_in_spanish_and_carries_a_working_link(): void
    {
        Notification::fake();
        $user = User::factory()->create(['email' => 'admin@example.com']);

        $this->post('/forgot-password', ['email' => 'admin@example.com'])->assertSessionHas('status');

        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $notification) use ($user) {
            $mail = $notification->toMail($user);

            $this->assertSame('Restablecer contraseña · ArtStarGang', $mail->subject);
            $this->assertSame('Restablecer contraseña', $mail->actionText);
            $this->assertStringContainsString('/reset-password/'.$notification->token, $mail->actionUrl);
            $this->assertStringContainsString(urlencode('admin@example.com'), $mail->actionUrl);

            return true;
        });
    }

    public function test_an_unknown_email_gets_the_same_answer_and_no_email(): void
    {
        Notification::fake();

        $this->post('/forgot-password', ['email' => 'nadie@example.com'])->assertSessionHas('status');

        Notification::assertNothingSent();
    }

    public function test_login_errors_are_in_spanish(): void
    {
        $user = User::factory()->create();
        $this->app->setLocale('es');

        $this->from('/login')->post('/login', ['email' => $user->email, 'password' => 'incorrecta'])
            ->assertSessionHasErrors(['email' => 'Estas credenciales no coinciden con nuestros registros.']);
    }
}