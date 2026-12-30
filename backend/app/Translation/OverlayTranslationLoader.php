<?php

namespace App\Translation;

use App\Services\LocaleService;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Translation\FileLoader;

class OverlayTranslationLoader extends FileLoader {
    /**
     * @param  array<int, string>|string  $path
     * @param  array<string, string>  $hints
     */
    public function __construct(
        Filesystem $files,
        array|string $path,
        private readonly LocaleService $localeService,
        array $hints = [],
    ) {
        parent::__construct($files, $path);

        foreach ($hints as $namespace => $hintPath) {
            $this->addNamespace($namespace, $hintPath);
        }
    }

    /**
     * Load the messages for the given locale, overlaying JSON backend/web sections on top of PHP files.
     *
     * @param  string  $locale
     * @param  string  $group
     * @param  string|null  $namespace
     * @return array<string, mixed>
     */
    public function load($locale, $group, $namespace = null): array {
        $base = parent::load($locale, $group, $namespace);

        $section = $group === '*' ? null : match (true) {
            $namespace === null || $namespace === '*' => 'backend',
            $namespace === 'web' => 'web',
            default => null,
        };

        $overlay = $section !== null ? $this->localeService->getSectionGroup($locale, $section, $group) : [];

        return empty($overlay) ? $base : array_replace_recursive($base, $overlay);
    }
}
