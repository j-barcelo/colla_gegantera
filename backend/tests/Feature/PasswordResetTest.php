<?php

namespace Tests\Feature;

use App\Models\PasswordResetToken;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\PasswordResetCodeNotification;
use App\Services\BrandingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class PasswordResetTest extends TestCase {
    use RefreshDatabase;

    private const string FORGOT_URL = '/api/forgot-password';
    private const string RESET_URL = '/api/reset-password';

    protected function setUp(): void {
        parent::setUp();
        User::factory()->admin()->create();
    }

    public function test_active_user_receives_hashed_six_digit_reset_code(): void {
        Notification::fake();
        $user = User::factory()->create(['email' => 'anna@geganters.cat']);

        $response = $this->postJson(self::FORGOT_URL, ['email' => $user->email]);

        $response->assertOk()->assertExactJson(['message' => __('auth.reset_code_sent')]);

        $sentCode = null;
        Notification::assertSentTo($user, PasswordResetCodeNotification::class, function (PasswordResetCodeNotification $notification) use (&$sentCode): bool {
            $sentCode = $notification->code;

            return preg_match('/^\d{6}$/', $notification->code) === 1 && $notification->expireMinutes === 15;
        });

        $record = PasswordResetToken::find($user->email);
        $this->assertNotNull($record);
        $this->assertNotSame($sentCode, $record->token);
        $this->assertTrue($record->matchesCode((string) $sentCode));
        $this->assertSame(0, $record->attempts);
    }

    public function test_non_eligible_emails_return_generic_response_without_sending_notification(): void {
        Notification::fake();
        $pending = User::factory()->pending()->create(['email' => 'pending@geganters.cat']);
        $deleted = User::factory()->create(['email' => 'deleted@geganters.cat']);
        $deleted->delete();
        $anonymized = User::factory()->create([
            'email' => 'anon@geganters.cat',
            'anonymized_at' => now(),
        ]);

        foreach (['missing@geganters.cat', $pending->email, $deleted->email, $anonymized->email] as $email) {
            $this->postJson(self::FORGOT_URL, ['email' => $email])
                ->assertOk()
                ->assertExactJson(['message' => __('auth.reset_code_sent')]);
        }

        Notification::assertNothingSent();
        $this->assertDatabaseCount('password_reset_tokens', 0);
    }

    public function test_forgot_password_throttles_duplicate_requests_within_window(): void {
        Notification::fake();
        $user = User::factory()->create(['email' => 'pere@geganters.cat']);

        $this->postJson(self::FORGOT_URL, ['email' => $user->email])->assertOk();
        $this->postJson(self::FORGOT_URL, ['email' => $user->email])->assertOk();

        Notification::assertSentTimes(PasswordResetCodeNotification::class, 1);

        $this->travel(61)->seconds();
        $this->postJson(self::FORGOT_URL, ['email' => $user->email])->assertOk();

        Notification::assertSentTimes(PasswordResetCodeNotification::class, 2);
    }

    public function test_user_can_reset_password_with_valid_code_and_revokes_tokens(): void {
        $user = User::factory()->create([
            'email' => 'laia@geganters.cat',
            'password' => 'old-password',
        ]);
        $user->createToken('device-1');
        $user->createToken('device-2');

        PasswordResetToken::create([
            'email' => $user->email,
            'token' => Hash::make('042819'),
            'attempts' => 0,
            'created_at' => now(),
        ]);

        $response = $this->postJson(self::RESET_URL, [
            'email' => $user->email,
            'code' => '042819',
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ]);

        $response->assertOk()->assertExactJson(['message' => __('auth.password_updated')]);
        $this->assertTrue(Hash::check('new-password-123', $user->fresh()->password));
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_expired_code_is_rejected_and_deleted(): void {
        $user = User::factory()->create([
            'email' => 'marc@geganters.cat',
            'password' => 'old-password',
        ]);

        PasswordResetToken::create([
            'email' => $user->email,
            'token' => Hash::make('123456'),
            'attempts' => 0,
            'created_at' => now()->subMinutes(16),
        ]);

        $this->postJson(self::RESET_URL, [
            'email' => $user->email,
            'code' => '123456',
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['code' => __('auth.reset_code_invalid')]);

        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        $this->assertTrue(Hash::check('old-password', $user->fresh()->password));
    }

    public function test_code_is_invalidated_after_five_failed_attempts(): void {
        $user = User::factory()->create([
            'email' => 'nuria@geganters.cat',
            'password' => 'old-password',
        ]);

        PasswordResetToken::create([
            'email' => $user->email,
            'token' => Hash::make('654321'),
            'attempts' => 0,
            'created_at' => now(),
        ]);

        Notification::fake();

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson(self::RESET_URL, [
                'email' => $user->email,
                'code' => '000000',
                'password' => 'new-password-123',
                'password_confirmation' => 'new-password-123',
            ])->assertUnprocessable()->assertJsonValidationErrors(['code' => __('auth.reset_code_invalid')]);
        }

        $this->assertDatabaseHas('password_reset_tokens', ['email' => $user->email, 'attempts' => 5]);

        $this->postJson(self::RESET_URL, [
            'email' => $user->email,
            'code' => '654321',
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['code' => __('auth.reset_code_invalid')]);

        // Exhausted row stays to preserve the 60s resend throttle even from a different IP
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.99'])
            ->postJson(self::FORGOT_URL, ['email' => $user->email])
            ->assertOk();
        Notification::assertNothingSent();
    }

    public function test_reset_code_email_renders_colla_branding_and_code(): void {
        Setting::updateOrCreate(['key' => BrandingService::KEY_COLLA_NAME], ['value' => 'Gegants de Test']);
        Setting::updateOrCreate(['key' => BrandingService::KEY_PRIMARY_COLOR], ['value' => '#c026d3']);
        Setting::updateOrCreate(['key' => BrandingService::KEY_LOGO_PATH], ['value' => '/storage/branding/logo.png']);

        $user = User::factory()->create(['email' => 'branded@geganters.cat']);
        $mail = (new PasswordResetCodeNotification('482910', 15))->toMail($user);

        $html = view($mail->view[0], $mail->viewData)->render();
        $text = view($mail->view[1], $mail->viewData)->render();

        $this->assertSame(__('auth.reset_email_subject') . ' — Gegants de Test', $mail->subject);
        $this->assertStringContainsString('Gegants de Test', $html);
        $this->assertStringContainsString('#c026d3', $html);
        $this->assertStringContainsString('/storage/branding/logo.png', $html);
        $this->assertStringContainsString('482910', $html);
        $this->assertStringContainsString(e(__('auth.reset_email_expire', ['minutes' => 15])), $html);
        $this->assertStringContainsString('482910', $text);
        $this->assertStringContainsString(__('auth.reset_email_expire', ['minutes' => 15]), $text);
        $this->assertStringContainsString('Gegants de Test', $text);
    }
}
