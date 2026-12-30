<?php

use App\Http\Middleware\EnsureUserIsAdmin;
use App\Http\Middleware\SetLocaleFromHeader;
use App\Http\Middleware\VerifyCollaLinkSignature;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Web\Middleware\EnsureApplicationIsInstalled;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: base_path('../web/routes.php'),
        api: __DIR__ . '/../routes/api.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*', headers: Request::HEADER_X_FORWARDED_PROTO | Request::HEADER_X_FORWARDED_PORT);
        $middleware->encryptCookies(except: ['colla_locale']);
        $middleware->prependToGroup('web', EnsureApplicationIsInstalled::class);
        $middleware->prependToGroup('api', EnsureApplicationIsInstalled::class);
        $middleware->appendToGroup('api', SetLocaleFromHeader::class);
        $middleware->appendToGroup('web', SetLocaleFromHeader::class);
        $middleware->alias([
            'admin' => EnsureUserIsAdmin::class,
            'colla-link.signed' => VerifyCollaLinkSignature::class,
        ]);
        $middleware->redirectGuestsTo(fn (Request $request) => $request->is('api/*') ? null : route('home'));
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontFlash(['db_password', 'mail_password', 'admin_password', 'admin_password_confirmation']);
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })
    ->create()
    ->usePublicPath(base_path('../public'));
