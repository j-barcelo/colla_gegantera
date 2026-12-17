<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Hash;

#[Fillable(['email', 'token', 'attempts', 'created_at'])]
#[Hidden(['token'])]
class PasswordResetToken extends Model {
    public const UPDATED_AT = null;
    public const int MAX_ATTEMPTS = 5;

    protected $primaryKey = 'email';

    public $incrementing = false;

    protected $keyType = 'string';

    /**
     * Determine whether a new reset code cannot be sent yet.
     */
    public function isThrottled(?int $seconds = null): bool {
        $seconds ??= (int) config('auth.passwords.users.throttle', 60);

        return $this->created_at?->copy()->addSeconds($seconds)->isFuture() ?? false;
    }

    /**
     * Determine whether the verification code has expired.
     */
    public function isExpired(?int $minutes = null): bool {
        $minutes ??= (int) config('auth.passwords.users.expire', 15);

        return !$this->created_at || $this->created_at->copy()->addMinutes($minutes)->isPast();
    }

    /**
     * Determine whether the code has reached the maximum failed attempts.
     */
    public function isExhausted(): bool {
        return $this->attempts >= self::MAX_ATTEMPTS;
    }

    /**
     * Verify a plain-text 6-digit code against the stored hash.
     */
    public function matchesCode(string $code): bool {
        return Hash::check($code, $this->token);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array {
        return [
            'attempts' => 'integer',
            'created_at' => 'datetime',
        ];
    }
}
