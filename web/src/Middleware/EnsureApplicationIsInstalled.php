<?php

namespace Web\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Web\Services\InstallerService;

class EnsureApplicationIsInstalled {
    public function __construct(
        public InstallerService $installer,
    ) {}

    /**
     * Redirect unconfigured installations to the installer and prevent re-installation.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response {
        $isInstallRoute = $request->routeIs('install.*') || $request->is('install', 'install/*');

        if (!$this->installer->isInstalled()) {
            return $this->handleUninstalled($request, $next, $isInstallRoute);
        }

        if ($isInstallRoute) {
            abort_if($request->expectsJson(), 404);

            return redirect()->route('home');
        }

        return $next($request);
    }

    /**
     * Handle incoming requests before the application has completed installation.
     *
     * @param  Closure(Request): Response  $next
     */
    private function handleUninstalled(Request $request, Closure $next, bool $isInstallRoute): Response {
        if (!$isInstallRoute && ($request->is('api/*') || $request->expectsJson())) {
            return response()->json(['message' => __('web::install.not_installed'), 'installed' => false], 503);
        }

        if (config('session.driver') === 'database') config(['session.driver' => 'file']);
        if (config('cache.default') === 'database') config(['cache.default' => 'file']);

        return $isInstallRoute ? $next($request) : redirect()->route('install.index');
    }
}
