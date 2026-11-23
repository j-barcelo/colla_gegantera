<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

class SetLocaleFromHeader {
    /**
     * Supported application locales.
     */
    private const array SUPPORTED_LOCALES = ['ca', 'es', 'en'];

    /**
     * Handle an incoming request and set application locale based on Accept-Language header.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response {
        $preferred = $request->getPreferredLanguage(self::SUPPORTED_LOCALES);
        $locale = $preferred ?? config('app.locale', 'ca');

        if (in_array($locale, self::SUPPORTED_LOCALES, true)) App::setLocale($locale);

        return $next($request);
    }
}
