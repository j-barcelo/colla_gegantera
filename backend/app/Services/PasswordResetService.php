<?php

namespace App\Services;

use App\Enums\UserStatus;
use App\Models\PasswordResetToken;
use App\Models\User;
use App\Notifications\PasswordResetCodeNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class PasswordResetService {
    /**
     * Issue and email a 6-digit reset code when the email belongs to an eligible active user.
     */
    public function sendCode(string $email): void {
        $user = $this->findActiveUser($email);
        if (!$user) return;

        $existing = PasswordResetToken::find($user->email);
        if ($existing?->isThrottled()) return;

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        PasswordResetToken::updateOrCreate(
            ['email' => $user->email],
            ['token' => Hash::make($code), 'attempts' => 0, 'created_at' => now()],
        );

        $user->notify(new PasswordResetCodeNotification($code, (int) config('auth.passwords.users.expire', 15)));
    }

    /**
     * Reset the user's password and revoke active tokens if the 6-digit code is valid.
     */
    public function resetPassword(string $email, string $code, string $password): bool {
        return DB::transaction(function () use ($email, $code, $password): bool {
            if (!$this->verifyAndDeleteCode($email, $code)) return false;

            $user = $this->findActiveUser($email);
            if (!$user) return false;

            $user->update(['password' => $password]);
            $user->tokens()->delete();

            return true;
        });
    }

    /**
     * Verify and delete a locked reset code, updating attempts or cleaning up expired records.
     */
    private function verifyAndDeleteCode(string $email, string $code): bool {
        $record = PasswordResetToken::whereKey($email)->lockForUpdate()->first();
        if (!$record || $record->isExhausted()) return false;

        if ($record->isExpired()) {
            $record->delete();
        } elseif (!$record->matchesCode($code)) {
            $record->increment('attempts');
        } else {
            $record->delete();

            return true;
        }

        return false;
    }

    /**
     * Find an active, non-anonymized user by email.
     */
    private function findActiveUser(string $email): ?User {
        return User::where('email', $email)->where('status', UserStatus::Active)->whereNull('anonymized_at')->first();
    }
}
