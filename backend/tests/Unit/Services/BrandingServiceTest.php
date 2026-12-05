<?php

namespace Tests\Unit\Services;

use App\Models\Setting;
use App\Services\BrandingService;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class BrandingServiceTest extends TestCase {
    use RefreshDatabase;

    public function test_falls_back_to_defaults_for_invalid_color_or_blank_name(): void {
        Setting::query()->create(['key' => BrandingService::KEY_COLLA_NAME, 'value' => '   ']);
        Setting::query()->create(['key' => BrandingService::KEY_PRIMARY_COLOR, 'value' => 'not-a-color']);

        $branding = (new BrandingService)->getBranding();

        $this->assertSame(BrandingService::DEFAULT_COLLA_NAME, $branding['colla_name']);
        $this->assertSame(BrandingService::DEFAULT_PRIMARY_COLOR, $branding['primary_color']);
        $this->assertNull($branding['logo_url']);
    }

    public function test_replaces_previous_logo_on_public_disk_when_saving_new_logo(): void {
        Storage::fake('public');
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('public');

        $service = new BrandingService;
        $first = $service->saveBranding('Colla Nova', '#123456', UploadedFile::fake()->image('first.png', 200, 200));
        $firstRelative = Str::after((string) $first['logo_url'], '/storage/');
        $disk->assertExists($firstRelative);

        $second = $service->saveBranding('Colla Nova', '#654321', UploadedFile::fake()->image('second.webp', 200, 200));
        $secondRelative = Str::after((string) $second['logo_url'], '/storage/');

        $disk->assertMissing($firstRelative);
        $disk->assertExists($secondRelative);
    }

    public function test_automatically_exposes_valid_custom_css_tokens_and_ignores_unsafe_ones(): void {
        Setting::query()->create(['key' => BrandingService::KEY_PRIMARY_COLOR, 'value' => '#00aae3']);
        Setting::query()->create(['key' => BrandingService::TOKEN_KEY_PREFIX . '--cl-secondary', 'value' => '#f59e0b']);
        Setting::query()->create(['key' => BrandingService::TOKEN_KEY_PREFIX . '--ff-base', 'value' => 'Rubik, sans-serif']);
        Setting::query()->create(['key' => BrandingService::TOKEN_KEY_PREFIX . '--bad-value', 'value' => 'red; background: url(javascript:alert(1))']);
        Setting::query()->create(['key' => BrandingService::TOKEN_KEY_PREFIX . '--invalid name', 'value' => '#000']);

        $branding = (new BrandingService)->getBranding();

        $this->assertSame([
            '--cl-primary' => '#00aae3',
            '--cl-secondary' => '#f59e0b',
            '--ff-base' => 'Rubik, sans-serif',
        ], $branding['tokens']);
    }
}
