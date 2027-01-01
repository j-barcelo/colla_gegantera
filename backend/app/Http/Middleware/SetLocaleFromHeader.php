<?php

namespace App\Http\Middleware;

use App\Services\LocaleService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

class SetLocaleFromHeader {
    private const string WEB_LOCALE_COOKIE = 'colla_locale';

    public function __construct(private readonly LocaleService $localeService) {}

    /**
     * Resolve request locale against active locales (web cookie -> Accept-Language -> colla default).
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response {
        $this->localeService->resetRuntimeCache();
        $activeLocales = $this->localeService->getActiveLocaleCodes();
        $locale = null;

        if (!$request->is('api/*') && !$request->expectsJson()) {
            $cookieLocale = $request->cookie(self::WEB_LOCALE_COOKIE);
            if (is_string($cookieLocale) && in_array($cookieLocale, $activeLocales, true)) {
                $locale = $cookieLocale;
            }
        }

        if ($locale === null && $request->headers->has('Accept-Language')) {
            $locale = $this->resolveFromAcceptLanguage($request, $activeLocales);
        }

        $locale ??= $this->localeService->getDefaultLocale();

        App::setLocale($locale);

        return $next($request);
    }

    /**
     * Match Accept-Language preferences against active locales (exact tag, then 2-letter language code).
     *
     * @param  list<string>  $activeLocales
     */
    private function resolveFromAcceptLanguage(Request $request, array $activeLocales): ?string {
        foreach ($request->getLanguages() as $preferred) {
            $normalized = strtolower(str_replace('_', '-', trim($preferred)));
            if (in_array($normalized, $activeLocales, true)) return $normalized;

            $primary = explode('-', $normalized)[0] ?? '';
            if ($primary !== '' && in_array($primary, $activeLocales, true)) return $primary;
        }

        return null;
    }
}
