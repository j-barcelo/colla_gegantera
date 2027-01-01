<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\Cache;
use InvalidArgumentException;
use Throwable;

class LocaleService {
    public const string FALLBACK_LOCALE = 'ca';
    public const string KEY_DEFAULT_LOCALE = 'default_locale';

    private const string LOCALE_CODE_PATTERN = '/^[a-z]{2}(?:-[a-z]{2})?$/';
    private const string CACHE_PREFIX = 'i18n:locale:';
    private const string JSON_EXTENSION = '.json';
    private const string MANIFEST_FILENAME = 'manifest.json';

    private readonly string $baseDir;
    private readonly string $overrideDir;

    /** @var ?array<string, mixed> */
    private ?array $manifestCache = null;

    /** @var ?list<array{code: string, name: string, version: string}> */
    private ?array $activeLocalesCache = null;

    /** @var array<string, string> */
    private array $versionCache = [];

    public function __construct(
        ?string $basePath = null,
        ?string $overridePath = null,
    ) {
        $this->baseDir = $basePath ?? lang_path('locales');
        $this->overrideDir = $overridePath ?? storage_path('app/locales');
    }

    /**
     * Clear per-request memoized state (manifest, active locales, and version hashes).
     */
    public function resetRuntimeCache(): void {
        $this->manifestCache = null;
        $this->activeLocalesCache = null;
        $this->versionCache = [];
    }

    /**
     * Validate a locale code strictly to prevent path traversal.
     */
    public function isValidCode(string $code): bool {
        return preg_match(self::LOCALE_CODE_PATTERN, $code) === 1;
    }

    /**
     * Return metadata for all active locales.
     *
     * @return list<array{code: string, name: string, version: string}>
     */
    public function getActiveLocales(): array {
        if ($this->activeLocalesCache !== null) return $this->activeLocalesCache;

        $manifest = $this->readManifest();
        $locales = [];

        foreach ($this->discoverLocaleCodes() as $code) {
            if (!$this->isLocaleActiveInManifest($code, $manifest)) continue;

            $version = $this->computeVersion($code);
            $doc = $this->getMergedDocument($code, $version);
            if ($doc === null) continue;

            $locales[] = [
                'code' => $code,
                'name' => $this->resolveDisplayName($code, $doc, $manifest),
                'version' => $version,
            ];
        }

        return $this->activeLocalesCache = $locales;
    }

    /**
     * Return the list of active locale codes.
     *
     * @return list<string>
     */
    public function getActiveLocaleCodes(): array {
        return array_values(array_map(
            static fn (array $locale): string => $locale['code'],
            $this->getActiveLocales(),
        ));
    }

    /**
     * Determine whether a locale code is valid, exists, and is active.
     */
    public function isActiveLocale(string $code): bool {
        return $this->isValidCode($code) && in_array($code, $this->getActiveLocaleCodes(), true);
    }

    /**
     * Return the configured default locale of the colla, falling back to 'ca' or first active locale.
     */
    public function getDefaultLocale(): string {
        $activeCodes = $this->getActiveLocaleCodes();

        try {
            $stored = Setting::query()->where('key', self::KEY_DEFAULT_LOCALE)->value('value');
            if (is_string($stored) && in_array($stored, $activeCodes, true)) return $stored;
        } catch (Throwable) {
            // Fall through to safe fallback when DB is unavailable or uninstalled
        }

        if (in_array(self::FALLBACK_LOCALE, $activeCodes, true)) return self::FALLBACK_LOCALE;

        return $activeCodes[0] ?? self::FALLBACK_LOCALE;
    }

    /**
     * Persist the default locale in the settings table after validating against active locales.
     */
    public function setDefaultLocale(string $code): string {
        if (!$this->isActiveLocale($code)) {
            throw new InvalidArgumentException(__('admin.locale_invalid'));
        }

        Setting::query()->updateOrCreate(
            ['key' => self::KEY_DEFAULT_LOCALE],
            ['value' => $code],
        );

        return $code;
    }

    /**
     * Return the client bundle (merged shared + app messages only) for an active locale.
     *
     * @return ?array{code: string, name: string, version: string, messages: array<string, mixed>}
     */
    public function getClientBundle(string $code): ?array {
        $manifest = $this->readManifest();
        $version = $this->isValidCode($code) && $this->isLocaleActiveInManifest($code, $manifest)
            ? $this->computeVersion($code)
            : null;
        $doc = $version !== null ? $this->getMergedDocument($code, $version) : null;

        if ($doc === null || $version === null) return null;

        $shared = isset($doc['shared']) && is_array($doc['shared']) ? $doc['shared'] : [];
        $app = isset($doc['app']) && is_array($doc['app']) ? $doc['app'] : [];

        return [
            'code' => $code,
            'name' => $this->resolveDisplayName($code, $doc, $manifest),
            'version' => $version,
            'messages' => array_replace_recursive($shared, $app),
        ];
    }

    /**
     * Return a translation group from a specific JSON section ('backend' or 'web') for OverlayTranslationLoader.
     *
     * @return array<string, mixed>
     */
    public function getSectionGroup(string $code, string $section, string $group): array {
        $manifest = $this->readManifest();
        $isAllowed = $this->isValidCode($code)
            && in_array($section, ['backend', 'web'], true)
            && $this->isLocaleActiveInManifest($code, $manifest);

        $doc = $isAllowed ? $this->getMergedDocument($code, $this->computeVersion($code)) : null;
        $groupData = is_array($doc[$section] ?? null) ? ($doc[$section][$group] ?? null) : null;

        return is_array($groupData) ? $groupData : [];
    }

    /**
     * Compute a 12-character SHA-256 version hash over base file, override file, and manifest.json.
     */
    public function computeVersion(string $code): string {
        if (isset($this->versionCache[$code])) return $this->versionCache[$code];

        $baseRaw = $this->readRawFile($this->baseDir . DIRECTORY_SEPARATOR . $code . self::JSON_EXTENSION);
        $overrideRaw = $this->readRawFile($this->overrideDir . DIRECTORY_SEPARATOR . $code . self::JSON_EXTENSION);
        $manifestRaw = $this->readRawFile($this->overrideDir . DIRECTORY_SEPARATOR . self::MANIFEST_FILENAME);

        return $this->versionCache[$code] = substr(hash('sha256', $baseRaw . "\0" . $overrideRaw . "\0" . $manifestRaw), 0, 12);
    }

    /**
     * Load and cache the merged JSON document for a locale keyed by code and version.
     *
     * @return ?array<string, mixed>
     */
    private function getMergedDocument(string $code, string $version): ?array {
        $baseFile = $this->baseDir . DIRECTORY_SEPARATOR . $code . self::JSON_EXTENSION;
        $overrideFile = $this->overrideDir . DIRECTORY_SEPARATOR . $code . self::JSON_EXTENSION;

        if (!is_file($baseFile) && !is_file($overrideFile)) return null;

        $cacheKey = self::CACHE_PREFIX . $code . ':' . $version;

        $cached = Cache::rememberForever($cacheKey, function () use ($baseFile, $overrideFile): array {
            $baseData = $this->readJsonFile($baseFile) ?? [];
            $overrideData = $this->readJsonFile($overrideFile) ?? [];

            return array_replace_recursive($baseData, $overrideData);
        });

        return is_array($cached) && !empty($cached) ? $cached : null;
    }

    /**
     * Discover all valid locale codes present in base and/or override directories.
     *
     * @return list<string>
     */
    private function discoverLocaleCodes(): array {
        $codes = [];

        foreach ([$this->baseDir, $this->overrideDir] as $dir) {
            if (!is_dir($dir)) continue;

            $entries = scandir($dir);
            if (!is_array($entries)) continue;

            foreach ($entries as $entry) {
                if (!str_ends_with($entry, self::JSON_EXTENSION) || $entry === self::MANIFEST_FILENAME) continue;
                $code = substr($entry, 0, -strlen(self::JSON_EXTENSION));
                if ($this->isValidCode($code)) $codes[$code] = true;
            }
        }

        $result = array_keys($codes);
        sort($result);

        return $result;
    }

    /**
     * Read optional manifest.json from the override directory.
     *
     * @return array<string, mixed>
     */
    private function readManifest(): array {
        if ($this->manifestCache !== null) return $this->manifestCache;

        $data = $this->readJsonFile($this->overrideDir . DIRECTORY_SEPARATOR . self::MANIFEST_FILENAME);
        $manifest = $data !== null && isset($data['locales']) && is_array($data['locales'])
            ? $data['locales']
            : ($data ?? []);

        return $this->manifestCache = $manifest;
    }

    /**
     * Determine whether a locale is active according to the optional manifest.
     *
     * @param  array<string, mixed>  $manifest
     */
    private function isLocaleActiveInManifest(string $code, array $manifest): bool {
        if (isset($manifest[$code]) && is_array($manifest[$code]) && array_key_exists('is_active', $manifest[$code])) {
            return (bool) $manifest[$code]['is_active'];
        }

        return true;
    }

    /**
     * Resolve display name for a locale from manifest override, JSON _meta, or code fallback.
     *
     * @param  array<string, mixed>  $doc
     * @param  array<string, mixed>  $manifest
     */
    private function resolveDisplayName(string $code, array $doc, array $manifest): string {
        $manifestName = $manifest[$code]['name'] ?? null;
        if (is_string($manifestName) && trim($manifestName) !== '') return trim($manifestName);

        $metaName = is_array($doc['_meta'] ?? null) ? ($doc['_meta']['name'] ?? null) : null;
        if (is_string($metaName) && trim($metaName) !== '') return trim($metaName);

        return strtoupper($code);
    }

    private function readRawFile(string $path): string {
        if (!is_file($path) || !is_readable($path)) return '';

        $contents = file_get_contents($path);

        return is_string($contents) ? $contents : '';
    }

    /**
     * @return ?array<string, mixed>
     */
    private function readJsonFile(string $path): ?array {
        $raw = $this->readRawFile($path);
        if ($raw === '') return null;

        try {
            $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);

            return is_array($decoded) ? $decoded : null;
        } catch (Throwable) {
            return null;
        }
    }
}
