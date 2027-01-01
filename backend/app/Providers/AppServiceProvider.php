<?php

namespace App\Providers;

use App\Services\LocaleService;
use App\Translation\OverlayTranslationLoader;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Contracts\Translation\Loader;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;
use Illuminate\Translation\FileLoader;

class AppServiceProvider extends ServiceProvider {
    /**
     * Register any application services.
     */
    public function register(): void {
        $this->app->singleton(LocaleService::class);

        $this->app->extend('translation.loader', function (Loader $loader, Application $app): OverlayTranslationLoader {
            $hints = $loader instanceof FileLoader ? $loader->namespaces() : [];

            return new OverlayTranslationLoader(
                $app->make('files'),
                $app->langPath(),
                $app->make(LocaleService::class),
                $hints,
            );
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void {
        Schema::defaultStringLength(191);
    }
}
