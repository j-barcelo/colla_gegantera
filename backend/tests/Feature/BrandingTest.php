<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Services\BrandingService;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BrandingTest extends TestCase {
    use RefreshDatabase;

    private const string BRANDING_ENDPOINT = '/api/branding';
    private const string ADMIN_BRANDING_ENDPOINT = '/api/admin/branding';
    private const string CUSTOM_PRIMARY_COLOR = '#d946ef';

    public function test_branding_endpoint_returns_503_when_application_is_not_installed(): void {
        $this->getJson(self::BRANDING_ENDPOINT)
            ->assertStatus(503)
            ->assertJson(['installed' => false]);
    }

    public function test_branding_endpoint_returns_defaults_when_no_custom_settings_exist(): void {
        User::factory()->admin()->create();

        $this->getJson(self::BRANDING_ENDPOINT)
            ->assertOk()
            ->assertJson([
                'data' => [
                    'colla_name' => BrandingService::DEFAULT_COLLA_NAME,
                    'primary_color' => BrandingService::DEFAULT_PRIMARY_COLOR,
                    'logo_url' => null,
                    'tokens' => [
                        '--cl-primary' => BrandingService::DEFAULT_PRIMARY_COLOR,
                    ],
                ],
            ]);
    }

    public function test_branding_endpoint_returns_persisted_branding_values(): void {
        Storage::fake('public');
        User::factory()->admin()->create();

        $logo = UploadedFile::fake()->image('escut.png', 400, 200);
        $service = app(BrandingService::class);
        $saved = $service->saveBranding('Gegants d\'Inca', '#D946EF', $logo);

        $this->getJson(self::BRANDING_ENDPOINT)
            ->assertOk()
            ->assertJson([
                'data' => [
                    'colla_name' => 'Gegants d\'Inca',
                    'primary_color' => self::CUSTOM_PRIMARY_COLOR,
                    'logo_url' => $saved['logo_url'],
                ],
            ]);

        $this->assertNotNull($saved['logo_url']);
        $this->assertStringStartsWith('/storage/branding/', $saved['logo_url']);
        $this->assertDatabaseHas('settings', [
            'key' => BrandingService::KEY_PRIMARY_COLOR,
            'value' => self::CUSTOM_PRIMARY_COLOR,
        ]);
        $this->assertSame(self::CUSTOM_PRIMARY_COLOR, Setting::query()->where('key', BrandingService::KEY_PRIMARY_COLOR)->value('value'));
    }

    public function test_non_admin_cannot_update_branding(): void {
        User::factory()->admin()->create();
        $member = User::factory()->create();

        $this->putJson(self::ADMIN_BRANDING_ENDPOINT, [
            'colla_name' => 'No Autoritzat',
            'primary_color' => '#111111',
        ])->assertUnauthorized();

        Sanctum::actingAs($member);

        $this->putJson(self::ADMIN_BRANDING_ENDPOINT, [
            'colla_name' => 'No Autoritzat',
            'primary_color' => '#111111',
        ])->assertForbidden();
    }

    public function test_admin_can_update_branding_and_remove_custom_logo(): void {
        Storage::fake('public');
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $logo = UploadedFile::fake()->image('nou-escut.png', 300, 150);

        $uploadResponse = $this->post(self::ADMIN_BRANDING_ENDPOINT, [
            '_method' => 'PUT',
            'colla_name' => 'Gegants Nous',
            'primary_color' => '#15803D',
            'colla_logo' => $logo,
        ], ['Accept' => 'application/json']);

        $uploadResponse->assertOk()
            ->assertJsonPath('message', __('admin.branding_updated'))
            ->assertJsonPath('data.colla_name', 'Gegants Nous')
            ->assertJsonPath('data.primary_color', '#15803d');

        $storedUrl = (string) $uploadResponse->json('data.logo_url');
        $this->assertStringStartsWith('/storage/branding/', $storedUrl);
        $disk->assertExists(Str::after($storedUrl, '/storage/'));

        $removeResponse = $this->putJson(self::ADMIN_BRANDING_ENDPOINT, [
            'colla_name' => 'Gegants Sense Logo',
            'primary_color' => '#1D4ED8',
            'remove_logo' => true,
        ]);

        $removeResponse->assertOk()
            ->assertJsonPath('data.colla_name', 'Gegants Sense Logo')
            ->assertJsonPath('data.primary_color', '#1d4ed8')
            ->assertJsonPath('data.logo_url', null);

        $disk->assertMissing(Str::after($storedUrl, '/storage/'));
    }

    public function test_admin_branding_update_validates_fields(): void {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->putJson(self::ADMIN_BRANDING_ENDPOINT, [
            'colla_name' => '',
            'primary_color' => 'invalid',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['colla_name', 'primary_color']);
    }
}
