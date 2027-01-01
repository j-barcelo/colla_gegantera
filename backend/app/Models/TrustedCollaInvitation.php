<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'created_by',
    'code_hash',
    'expires_at',
    'used_at',
])]
class TrustedCollaInvitation extends Model {
    public const int CODE_LENGTH = 6;

    public const int TTL_MINUTES = 15;

    public const string ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    /**
     * Normalize a user-supplied code by removing whitespace/hyphens and uppercasing.
     */
    public static function normalizeCode(string $rawCode): string {
        return strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', $rawCode));
    }

    /**
     * Format a normalized 6-character code as XXX-XXX for display.
     */
    public static function formatCode(string $normalizedCode): string {
        if (strlen($normalizedCode) !== self::CODE_LENGTH) return $normalizedCode;

        return substr($normalizedCode, 0, 3) . '-' . substr($normalizedCode, 3, 3);
    }

    /**
     * Hash a normalized invitation code with SHA-256.
     */
    public static function hashCode(string $normalizedCode): string {
        return hash('sha256', $normalizedCode);
    }

    /**
     * Generate a cryptographically secure random invitation code.
     */
    public static function generateRawCode(): string {
        $alphabet = self::ALPHABET;
        $maxIndex = strlen($alphabet) - 1;
        $code = '';

        for ($i = 0; $i < self::CODE_LENGTH; $i++) {
            $code .= $alphabet[random_int(0, $maxIndex)];
        }

        return $code;
    }

    /**
     * Whether the invitation is still valid and usable.
     */
    public function isUsable(): bool {
        return $this->used_at === null && $this->expires_at->isFuture();
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array {
        return [
            'expires_at' => 'datetime',
            'used_at' => 'datetime',
        ];
    }
}
