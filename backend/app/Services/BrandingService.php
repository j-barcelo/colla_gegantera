<?php

namespace App\Services;

use App\Models\Setting;
use App\Support\PublicStorage;
use App\Support\SvgSanitizer;
use Closure;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use InvalidArgumentException;
use Throwable;

class BrandingService {
    public const string DEFAULT_COLLA_NAME = 'Colla Gegantera';
    public const string DEFAULT_PRIMARY_COLOR = '#7d726e';

    public const string KEY_COLLA_NAME = 'colla_name';
    public const string KEY_PRIMARY_COLOR = 'primary_color';
    public const string KEY_LOGO_PATH = 'logo_path';
    public const string TOKEN_KEY_PREFIX = 'token:';

    private const string HEX_COLOR_PATTERN = '/^#[0-9a-fA-F]{6}$/';
    private const string CSS_VAR_NAME_PATTERN = '/^--[a-z0-9-]+$/';
    private const string UNSAFE_CSS_VALUE_PATTERN = '/[;{}<>\r\n]|url\s*\(|expression\s*\(/i';

    /**
     * Return shared Laravel validation rules for uploaded colla logos (JPG, PNG, WebP, or sanitized SVG).
     *
     * @return list<mixed>
     */
    public static function logoValidationRules(): array {
        return [
            'nullable',
            'file',
            'extensions:webp,jpg,jpeg,png,svg',
            'mimes:webp,jpg,jpeg,png,svg',
            'max:5120',
            static function (string $attribute, mixed $value, Closure $fail): void {
                if ($value instanceof UploadedFile && self::isSvgFile($value) && SvgSanitizer::sanitize((string) $value->get()) === null) {
                    $fail(__('validation.mimes', ['attribute' => $attribute, 'values' => 'webp, jpg, jpeg, png, svg']));
                }
            },
        ];
    }

    /**
     * Return the current branding settings with safe defaults when uninstalled or unset.
     *
     * @return array{colla_name: string, primary_color: string, logo_url: ?string, tokens: array<string, string>}
     */
    public function getBranding(): array {
        $defaults = [
            'colla_name' => self::DEFAULT_COLLA_NAME,
            'primary_color' => self::DEFAULT_PRIMARY_COLOR,
            'logo_url' => null,
            'tokens' => ['--cl-primary' => self::DEFAULT_PRIMARY_COLOR],
        ];

        try {
            if (!Schema::hasTable('settings')) return $defaults;

            $values = Setting::query()
                ->whereIn('key', [self::KEY_COLLA_NAME, self::KEY_PRIMARY_COLOR, self::KEY_LOGO_PATH])
                ->orWhere('key', 'like', self::TOKEN_KEY_PREFIX . '--%')
                ->pluck('value', 'key');

            $name = trim((string) ($values[self::KEY_COLLA_NAME] ?? ''));
            $color = $this->normalizeHexColor((string) ($values[self::KEY_PRIMARY_COLOR] ?? '')) ?? self::DEFAULT_PRIMARY_COLOR;
            $logoPath = $values[self::KEY_LOGO_PATH] ?? null;

            $tokens = ['--cl-primary' => $color];
            foreach ($values as $key => $rawValue) {
                if (!is_string($key) || !str_starts_with($key, self::TOKEN_KEY_PREFIX)) continue;
                $cssVar = Str::after($key, self::TOKEN_KEY_PREFIX);
                $safeValue = $this->sanitizeCssTokenValue((string) $rawValue);
                if (preg_match(self::CSS_VAR_NAME_PATTERN, $cssVar) && $safeValue !== null) {
                    $tokens[$cssVar] = $safeValue;
                }
            }
            $tokens['--cl-primary'] = $color;

            return [
                'colla_name' => $name !== '' ? $name : self::DEFAULT_COLLA_NAME,
                'primary_color' => $color,
                'logo_url' => ($logoPath !== null && $logoPath !== '') ? (string) $logoPath : null,
                'tokens' => $tokens,
            ];
        } catch (Throwable) {
            return $defaults;
        }
    }

    /**
     * Persist colla name, primary color, and optional logo file into settings and public storage.
     *
     * @return array{colla_name: string, primary_color: string, logo_url: ?string}
     */
    public function saveBranding(
        string $collaName,
        string $primaryColor,
        ?UploadedFile $logo = null,
        bool $removeLogo = false,
    ): array {
        $normalizedName = trim($collaName) !== '' ? trim($collaName) : self::DEFAULT_COLLA_NAME;
        $normalizedColor = $this->normalizeHexColor($primaryColor) ?? self::DEFAULT_PRIMARY_COLOR;

        $entries = [
            self::KEY_COLLA_NAME => $normalizedName,
            self::KEY_PRIMARY_COLOR => $normalizedColor,
        ];

        if ($logo !== null || $removeLogo) {
            $previousLogo = Setting::query()->where('key', self::KEY_LOGO_PATH)->value('value');
            PublicStorage::delete(is_string($previousLogo) ? $previousLogo : null);

            $entries[self::KEY_LOGO_PATH] = $logo !== null ? $this->storeLogo($logo) : null;
        }

        foreach ($entries as $key => $value) {
            Setting::query()->updateOrCreate(['key' => $key], ['value' => $value]);
        }

        return $this->getBranding();
    }

    private function storeLogo(UploadedFile $logo): string {
        if (self::isSvgFile($logo)) {
            $sanitized = SvgSanitizer::sanitize((string) $logo->get());
            if ($sanitized === null) {
                throw new InvalidArgumentException(__('validation.mimes', [
                    'attribute' => 'colla_logo',
                    'values' => 'webp, jpg, jpeg, png, svg',
                ]));
            }

            return PublicStorage::storeContent($sanitized, 'branding', 'svg');
        }

        return PublicStorage::store($logo, 'branding');
    }

    public static function isSvgFile(UploadedFile $file): bool {
        $extension = strtolower($file->getClientOriginalExtension());
        $mimeType = strtolower((string) $file->getMimeType());

        return $extension === 'svg' || str_contains($mimeType, 'svg');
    }

    public function normalizeHexColor(mixed $value): ?string {
        if (!is_string($value)) return null;

        $trimmed = trim($value);
        if (!preg_match(self::HEX_COLOR_PATTERN, $trimmed)) return null;

        return strtolower($trimmed);
    }

    private function sanitizeCssTokenValue(string $value): ?string {
        $trimmed = trim($value);
        if ($trimmed === '' || preg_match(self::UNSAFE_CSS_VALUE_PATTERN, $trimmed)) return null;

        return $trimmed;
    }
}
