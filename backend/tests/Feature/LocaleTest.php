<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Services\LocaleService;
use App\Translation\OverlayTranslationLoader;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Cache;
use Illuminate\Translation\FileLoader;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LocaleTest extends TestCase {
    use RefreshDatabase;

    private const string LOCALES_ENDPOINT = '/api/locales';
    private const string ES_VERSIONED_QUERY = '/es?v=';
    private const string ADMIN_LOCALE_ENDPOINT = '/api/admin/locale';

    private string $tempOverrideDir;

    protected function setUp(): void {
        parent::setUp();

        $this->tempOverrideDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'colla-locales-test-' . uniqid('', true);
        mkdir($this->tempOverrideDir, 0777, true);

        $this->bindLocaleServiceWithOverrideDir($this->tempOverrideDir);
        Cache::flush();
    }

    protected function tearDown(): void {
        $this->removeDirectory($this->tempOverrideDir);
        parent::tearDown();
    }

    public function test_locales_index_returns_active_locales_with_etag_and_304(): void {
        User::factory()->admin()->create();

        $response = $this->getJson(self::LOCALES_ENDPOINT);

        $response->assertOk()
            ->assertJsonPath('default_locale', 'ca')
            ->assertJsonStructure([
                'default_locale',
                'locales' => [
                    ['code', 'name', 'version'],
                ],
            ]);

        $codes = array_column($response->json('locales'), 'code');
        $this->assertSame(['ca', 'en', 'es'], $codes);

        $etag = $response->headers->get('ETag');
        $this->assertNotEmpty($etag);
        $this->assertStringContainsString('no-cache', (string) $response->headers->get('Cache-Control'));

        $this->getJson(self::LOCALES_ENDPOINT, ['If-None-Match' => $etag])
            ->assertStatus(304);
    }

    public function test_locale_bundle_returns_only_shared_and_app_with_immutable_cache_and_304(): void {
        User::factory()->admin()->create();

        $indexResponse = $this->getJson(self::LOCALES_ENDPOINT)->assertOk();
        $esEntry = collect($indexResponse->json('locales'))->firstWhere('code', 'es');
        $this->assertNotNull($esEntry);

        $version = $esEntry['version'];
        $this->assertSame(12, strlen($version));

        $matchedResponse = $this->getJson(self::LOCALES_ENDPOINT . self::ES_VERSIONED_QUERY . $version);
        $matchedResponse->assertOk()
            ->assertJsonPath('code', 'es')
            ->assertJsonPath('name', 'Español')
            ->assertJsonPath('version', $version);

        $cacheControl = (string) $matchedResponse->headers->get('Cache-Control');
        $this->assertStringContainsString('immutable', $cacheControl);
        $this->assertStringContainsString('max-age=31536000', $cacheControl);

        $messages = $matchedResponse->json('messages');
        $this->assertArrayHasKey('common', $messages);
        $this->assertArrayHasKey('auth', $messages);
        $this->assertArrayNotHasKey('_meta', $messages);
        $this->assertArrayNotHasKey('backend', $messages);
        $this->assertArrayNotHasKey('web', $messages);

        $etag = (string) $matchedResponse->headers->get('ETag');
        $this->assertNotEmpty($etag);

        $this->getJson(self::LOCALES_ENDPOINT . self::ES_VERSIONED_QUERY . $version, ['If-None-Match' => $etag])
            ->assertStatus(304);

        $mismatchedResponse = $this->getJson(self::LOCALES_ENDPOINT . self::ES_VERSIONED_QUERY . 'outdated0000');
        $mismatchedResponse->assertOk();
        $mismatchedCacheControl = (string) $mismatchedResponse->headers->get('Cache-Control');
        $this->assertStringContainsString('no-cache', $mismatchedCacheControl);
        $this->assertStringNotContainsString('immutable', $mismatchedCacheControl);
    }

    public function test_invalid_or_unknown_locale_code_returns_404(): void {
        User::factory()->admin()->create();

        $this->getJson(self::LOCALES_ENDPOINT . '/xx')->assertNotFound();
        $this->getJson(self::LOCALES_ENDPOINT . '/invalid_code')->assertNotFound();
    }

    public function test_storage_overrides_merge_app_backend_and_web_translations_and_bust_version(): void {
        User::factory()->admin()->create();

        $initialIndex = $this->getJson(self::LOCALES_ENDPOINT)->assertOk();
        $initialVersion = collect($initialIndex->json('locales'))->firstWhere('code', 'es')['version'];

        $overridePayload = [
            'app' => [
                'navigation' => [
                    'home' => 'Inicio personalizado',
                ],
            ],
            'backend' => [
                'admin' => [
                    'locale_updated' => 'Idioma de la colla guardado (override).',
                ],
            ],
            'web' => [
                'home' => [
                    'subtitle' => 'Subtítulo web personalizado',
                ],
            ],
        ];

        file_put_contents(
            $this->tempOverrideDir . DIRECTORY_SEPARATOR . 'es.json',
            json_encode($overridePayload, JSON_THROW_ON_ERROR),
        );

        $updatedIndex = $this->getJson(self::LOCALES_ENDPOINT)->assertOk();
        $updatedVersion = collect($updatedIndex->json('locales'))->firstWhere('code', 'es')['version'];
        $this->assertNotSame($initialVersion, $updatedVersion);

        $bundleResponse = $this->getJson(self::LOCALES_ENDPOINT . self::ES_VERSIONED_QUERY . $updatedVersion)->assertOk();
        $this->assertSame('Inicio personalizado', $bundleResponse->json('messages.navigation.home'));
        $this->assertSame('Galería', $bundleResponse->json('messages.navigation.gallery'));

        App::setLocale('es');
        app('translator')->setLoaded([]);
        $this->assertSame('Idioma de la colla guardado (override).', __('admin.locale_updated'));
        $this->assertSame('Subtítulo web personalizado', __('web::home.subtitle'));
    }

    public function test_manifest_is_active_false_hides_and_disables_locale(): void {
        $admin = User::factory()->admin()->create();

        file_put_contents(
            $this->tempOverrideDir . DIRECTORY_SEPARATOR . 'manifest.json',
            json_encode([
                'en' => ['is_active' => false],
                'es' => ['is_active' => true, 'name' => 'Castellano'],
            ], JSON_THROW_ON_ERROR),
        );

        $indexResponse = $this->getJson(self::LOCALES_ENDPOINT)->assertOk();
        $locales = collect($indexResponse->json('locales'));

        $this->assertNull($locales->firstWhere('code', 'en'));
        $this->assertSame('Castellano', $locales->firstWhere('code', 'es')['name']);

        $this->getJson(self::LOCALES_ENDPOINT . '/en')->assertNotFound();

        Sanctum::actingAs($admin);
        $this->putJson(self::ADMIN_LOCALE_ENDPOINT, ['locale' => 'en'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['locale']);
    }

    public function test_admin_locale_endpoint_enforces_permissions_and_persists_default_locale(): void {
        $admin = User::factory()->admin()->create();
        $member = User::factory()->create();

        $this->putJson(self::ADMIN_LOCALE_ENDPOINT, ['locale' => 'es'])
            ->assertUnauthorized();

        Sanctum::actingAs($member);
        $this->putJson(self::ADMIN_LOCALE_ENDPOINT, ['locale' => 'es'])
            ->assertForbidden();

        Sanctum::actingAs($admin);
        $this->putJson(self::ADMIN_LOCALE_ENDPOINT, ['locale' => 'xx'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['locale']);

        $this->putJson(self::ADMIN_LOCALE_ENDPOINT, ['locale' => 'es'])
            ->assertOk()
            ->assertJsonPath('data.default_locale', 'es');

        $this->assertSame('es', Setting::query()->where('key', LocaleService::KEY_DEFAULT_LOCALE)->value('value'));

        $this->getJson(self::LOCALES_ENDPOINT)
            ->assertOk()
            ->assertJsonPath('default_locale', 'es');
    }

    public function test_accept_language_header_sets_request_locale_and_falls_back_to_default(): void {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->putJson(self::ADMIN_LOCALE_ENDPOINT, ['locale' => 'en'], ['Accept-Language' => 'en-US,en;q=0.9'])
            ->assertOk()
            ->assertJsonPath('message', 'Colla default language updated successfully.');

        $this->putJson(self::ADMIN_LOCALE_ENDPOINT, ['locale' => 'es'], ['Accept-Language' => 'es-ES,es;q=0.9'])
            ->assertOk()
            ->assertJsonPath('message', 'Idioma predeterminado de la colla actualizado correctamente.');

        // Unsupported Accept-Language falls back to persisted default_locale ('es')
        $this->putJson(self::ADMIN_LOCALE_ENDPOINT, ['locale' => 'ca'], ['Accept-Language' => 'de-DE'])
            ->assertOk()
            ->assertJsonPath('message', 'Idioma predeterminado de la colla actualizado correctamente.');
    }

    public function test_unencrypted_web_locale_cookie_overrides_accept_language_on_web_routes(): void {
        User::factory()->admin()->create();

        $this->withUnencryptedCookie('colla_locale', 'es')
            ->withHeader('Accept-Language', 'en-US,en;q=0.9')
            ->get('/')
            ->assertOk()
            ->assertSee('<html lang="es">', false);
    }

    private function bindLocaleServiceWithOverrideDir(string $overrideDir): void {
        $service = new LocaleService(lang_path('locales'), $overrideDir);
        $this->app->instance(LocaleService::class, $service);

        $existingLoader = $this->app->make('translation.loader');
        $hints = $existingLoader instanceof FileLoader ? $existingLoader->namespaces() : [];

        $overlayLoader = new OverlayTranslationLoader(
            $this->app->make(Filesystem::class),
            $this->app->langPath(),
            $service,
            $hints,
        );

        $this->app->instance('translation.loader', $overlayLoader);
        $this->app->forgetInstance('translator');
    }

    private function removeDirectory(string $dir): void {
        if (!is_dir($dir)) return;

        foreach (scandir($dir) ?: [] as $item) {
            if ($item === '.' || $item === '..') continue;
            $path = $dir . DIRECTORY_SEPARATOR . $item;
            if (is_dir($path)) {
                $this->removeDirectory($path);
            } else {
                @unlink($path);
            }
        }

        @rmdir($dir);
    }
}
