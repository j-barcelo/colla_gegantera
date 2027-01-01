<?php

namespace Tests\Unit;

use App\Models\Setting;
use App\Models\TrustedColla;
use App\Models\TrustedCollaInvitation;
use App\Models\User;
use App\Services\CollaLinkService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class CollaLinkServiceTest extends TestCase {
    use RefreshDatabase;

    private CollaLinkService $service;

    protected function setUp(): void {
        parent::setUp();
        $this->service = app(CollaLinkService::class);
    }

    public function test_signed_headers_includes_accept_and_respects_explicit_timestamp(): void {
        $colla = TrustedColla::factory()->create([
            'shared_secret' => 'super-secret-key',
        ]);

        $headers = $this->service->signedHeaders($colla, 'https://self.cat', '{"ok":true}', '1700000000');

        $this->assertSame([
            'Accept' => CollaLinkService::JSON_CONTENT_TYPE,
            'X-Colla-Url' => 'https://self.cat',
            'X-Colla-Timestamp' => '1700000000',
            'X-Colla-Signature' => $this->service->computeSignature('super-secret-key', '{"ok":true}', '1700000000'),
        ], $headers);
    }

    public function test_resolve_self_url_uses_config_with_fallback_to_request_base_url(): void {
        config(['app.url' => '  https://CONFIG.CAT/api/  ']);
        $this->assertSame('https://config.cat', $this->service->resolveSelfUrl('https://request.cat'));

        config(['app.url' => '   ']);
        $this->assertSame('https://request.cat', $this->service->resolveSelfUrl('https://request.cat/'));

        config(['app.url' => '']);
        $this->assertSame('ftp://raw-host', $this->service->resolveSelfUrl('ftp://raw-host/'));
    }

    public function test_resolve_remote_asset_url_handles_null_blank_absolute_and_relative_paths(): void {
        $this->assertNull($this->service->resolveRemoteAssetUrl('https://colla.cat', null));
        $this->assertNull($this->service->resolveRemoteAssetUrl('https://colla.cat', '   '));
        $this->assertSame(
            'http://cdn.colla.cat/logo.png',
            $this->service->resolveRemoteAssetUrl('https://colla.cat', '  http://cdn.colla.cat/logo.png  '),
        );
        $this->assertSame(
            'https://cdn.colla.cat/logo.png',
            $this->service->resolveRemoteAssetUrl('https://colla.cat', ' https://cdn.colla.cat/logo.png '),
        );
        $this->assertSame(
            'https://colla.cat/storage/logo.png',
            $this->service->resolveRemoteAssetUrl('https://colla.cat/', '/storage/logo.png'),
        );
    }

    public function test_get_local_branding_snapshot_and_generate_invitation_persist_expected_fields(): void {
        config(['app.url' => 'https://local.cat', 'app.name' => 'Fallback App']);
        Setting::query()->updateOrCreate(['key' => 'colla_name'], ['value' => 'Colla Local']);
        Setting::query()->updateOrCreate(['key' => 'logo_path'], ['value' => '/storage/branding/local.webp']);
        Setting::query()->updateOrCreate(['key' => 'primary_color'], ['value' => '#ABCDEF']);

        $snapshot = $this->service->getLocalBrandingSnapshot();

        $this->assertSame([
            'colla_name' => 'Colla Local',
            'logo_url' => 'https://local.cat/storage/branding/local.webp',
            'primary_color' => '#abcdef',
        ], $snapshot);

        $creator = User::factory()->admin()->create();
        $invite = $this->service->generateInvitation($creator);

        $this->assertSame('https://local.cat', $invite['api_url']);
        $this->assertNotEmpty($invite['expires_at']);
        $this->assertDatabaseHas('trusted_colla_invitations', [
            'created_by' => $creator->id,
            'code_hash' => TrustedCollaInvitation::hashCode($invite['code']),
        ]);
    }

    public function test_preview_and_connect_happy_path_send_expected_payload_and_persist_all_fields(): void {
        config(['app.url' => 'https://local.cat']);
        Setting::query()->updateOrCreate(['key' => 'colla_name'], ['value' => 'Colla Local']);
        Setting::query()->updateOrCreate(['key' => 'logo_path'], ['value' => '/storage/branding/local.png']);
        Setting::query()->updateOrCreate(['key' => 'primary_color'], ['value' => '#112233']);

        Http::fake([
            'https://nova.cat/api/branding' => Http::response([
                'data' => [
                    'colla_name' => '  Colla Nova  ',
                    'logo_url' => '/storage/branding/nova.png',
                    'primary_color' => '#445566',
                ],
            ], 200),
            'https://nova.cat/api/colla-links/handshake' => Http::response([
                'data' => [
                    'name' => '  Colla Nova  ',
                    'logo_url' => '/storage/branding/nova.png',
                    'primary_color' => '#445566',
                    'shared_secret' => str_repeat('z', 64),
                ],
            ], 201),
        ]);

        $preview = $this->service->previewColla('https://nova.cat');
        $this->assertSame([
            'name' => 'Colla Nova',
            'api_url' => 'https://nova.cat',
            'logo_url' => 'https://nova.cat/storage/branding/nova.png',
            'primary_color' => '#445566',
        ], $preview);

        $colla = $this->service->connectToColla('https://nova.cat', 'k7m-4px');

        Http::assertSent(fn ($req) => $req->url() === 'https://nova.cat/api/colla-links/handshake'
            && $req['code'] === 'K7M4PX'
            && $req['api_url'] === 'https://local.cat'
            && $req['name'] === 'Colla Local'
            && $req['logo_url'] === 'https://local.cat/storage/branding/local.png'
            && $req['primary_color'] === '#112233');

        $this->assertSame('Colla Nova', $colla->name);
        $this->assertSame('https://nova.cat/storage/branding/nova.png', $colla->logo_url);
        $this->assertSame('#445566', $colla->primary_color);
        $this->assertTrue($colla->can_send);
        $this->assertTrue($colla->can_receive);
        $this->assertNotNull($colla->last_synced_at);
    }

    public function test_preview_and_connect_handle_remote_and_validation_errors(): void {
        config(['app.url' => 'https://local.cat']);
        TrustedColla::factory()->create(['api_url' => 'https://linked.cat']);

        // Already linked
        try {
            $this->service->previewColla('https://linked.cat');
            $this->fail('Expected already_linked error');
        } catch (ValidationException $e) {
            $this->assertSame([__('colla_links.already_linked')], $e->errors()['api_url']);
        }

        // Unreachable / non-200 / invalid branding payload
        Http::fake([
            'https://down.cat/api/branding' => fn () => throw new ConnectionException('Timeout'),
            'https://err500.cat/api/branding' => Http::response([], 500),
            'https://badjson.cat/api/branding' => Http::response(['data' => ['colla_name' => '   ']], 200),
            'https://fail422.cat/api/colla-links/handshake' => Http::response(['message' => 'Codi caducat'], 422),
            'https://fail500.cat/api/colla-links/handshake' => Http::response([], 500),
            'https://badhs.cat/api/colla-links/handshake' => Http::response(['data' => ['name' => '']], 201),
        ]);

        foreach (['https://down.cat', 'https://err500.cat'] as $url) {
            try {
                $this->service->previewColla($url);
                $this->fail("Expected unreachable error for {$url}");
            } catch (ValidationException $e) {
                $this->assertSame([__('colla_links.unreachable_colla')], $e->errors()['api_url']);
            }
        }

        try {
            $this->service->previewColla('https://badjson.cat');
            $this->fail('Expected invalid_colla_backend error');
        } catch (ValidationException $e) {
            $this->assertSame([__('colla_links.invalid_colla_backend')], $e->errors()['api_url']);
        }

        // Invalid short code
        try {
            $this->service->connectToColla('https://fail422.cat', 'AB');
            $this->fail('Expected invalid_or_expired_code error');
        } catch (ValidationException $e) {
            $this->assertSame([__('colla_links.invalid_or_expired_code')], $e->errors()['code']);
        }

        // 422 maps message to code field
        try {
            $this->service->connectToColla('https://fail422.cat', 'K7M-4PX');
            $this->fail('Expected 422 handshake error');
        } catch (ValidationException $e) {
            $this->assertSame(['Codi caducat'], $e->errors()['code']);
        }

        // 500 maps fallback message to api_url field
        try {
            $this->service->connectToColla('https://fail500.cat', 'K7M-4PX');
            $this->fail('Expected 500 handshake error');
        } catch (ValidationException $e) {
            $this->assertSame([__('colla_links.handshake_failed')], $e->errors()['api_url']);
        }

        // Malformed handshake data payload
        try {
            $this->service->connectToColla('https://badhs.cat', 'K7M-4PX');
            $this->fail('Expected malformed handshake payload error');
        } catch (ValidationException $e) {
            $this->assertSame([__('colla_links.handshake_failed')], $e->errors()['api_url']);
        }
    }

    public function test_refresh_collas_branding_and_best_effort_unlink(): void {
        config(['app.url' => 'https://local.cat']);

        $fresh = TrustedColla::factory()->create([
            'name' => 'Colla Fresca',
            'api_url' => 'https://fresh.cat',
            'primary_color' => '#111111',
            'last_synced_at' => now(),
        ]);
        $staleOk = TrustedColla::factory()->create([
            'name' => 'Colla Antiga',
            'api_url' => 'https://stale-ok.cat',
            'primary_color' => '#222222',
            'last_synced_at' => now()->subHours(25),
        ]);
        $orphaned = TrustedColla::factory()->create([
            'name' => 'Colla Revocada',
            'api_url' => 'https://revoked.cat',
            'primary_color' => '#333333',
            'last_synced_at' => now()->subHours(25),
        ]);
        $tempError = TrustedColla::factory()->create([
            'name' => 'Colla Error',
            'api_url' => 'https://temp-err.cat',
            'primary_color' => '#444444',
            'last_synced_at' => null,
        ]);

        Http::fake([
            'https://stale-ok.cat/api/colla-links/status' => Http::response([
                'data' => [
                    'colla_name' => '  Colla Renovada  ',
                    'logo_url' => '/storage/new.png',
                    'primary_color' => '#654321',
                ],
            ], 200),
            'https://revoked.cat/api/colla-links/status' => Http::response([], 401),
            'https://temp-err.cat/api/colla-links/status' => Http::response([], 500),
            'https://fresh.cat/api/colla-links/unlink' => fn () => throw new ConnectionException('Down'),
        ]);

        $refreshed = $this->service->refreshCollasBranding();

        $this->assertCount(3, $refreshed);
        $this->assertDatabaseMissing('trusted_collas', ['id' => $orphaned->id]);
        $this->assertDatabaseHas('trusted_collas', [
            'id' => $staleOk->id,
            'name' => 'Colla Renovada',
            'logo_url' => 'https://stale-ok.cat/storage/new.png',
            'primary_color' => '#654321',
        ]);
        $this->assertDatabaseHas('trusted_collas', ['id' => $tempError->id]);

        // Unlink still deletes locally even when remote throws ConnectionException
        $this->service->unlinkColla($fresh);
        $this->assertDatabaseMissing('trusted_collas', ['id' => $fresh->id]);
    }
}
