<?php

namespace Tests\Feature;

use App\Enums\EventType;
use App\Models\Event;
use App\Models\TrustedColla;
use App\Models\TrustedCollaInvitation;
use App\Models\User;
use App\Services\CollaLinkService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

class CollaLinksTest extends TestCase {
    use RefreshDatabase;

    private const string ADMIN_COLLAS_URL = '/api/admin/trusted-collas';

    private const string HANDSHAKE_URL = '/api/colla-links/handshake';

    private const string COLLA_LINKS_EVENTS_URL = '/api/colla-links/events';

    private const string COLLA_A_URL = 'https://colla-a.cat';

    private const string COLLA_B_URL = 'https://colla-b.cat';

    private const string COLLA_ORG_URL = 'https://colla-org.cat';

    private const string COLLA_ORG_EVENT_UID = 'https://colla-org.cat#event-42';

    private const string DEMO_COLLA_NAME = 'Gegants de Prova';

    private const string DEMO_LOGO_PATH = '/storage/branding/logo.png';

    private User $admin;

    protected function setUp(): void {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
    }

    public function test_non_admin_cannot_access_trusted_collas_admin_endpoints(): void {
        $member = User::factory()->create();
        Sanctum::actingAs($member);

        $this->getJson(self::ADMIN_COLLAS_URL)->assertForbidden();
        $this->postJson(self::ADMIN_COLLAS_URL . '/invitations')->assertForbidden();
        $this->postJson(self::ADMIN_COLLAS_URL . '/preview', ['api_url' => self::COLLA_B_URL])->assertForbidden();
        $this->postJson(self::ADMIN_COLLAS_URL . '/connect', [
            'api_url' => self::COLLA_B_URL,
            'code' => 'ABC-DEF',
        ])->assertForbidden();
    }

    public function test_admin_can_generate_invitation_and_remote_colla_completes_single_use_handshake(): void {
        Sanctum::actingAs($this->admin);

        $inviteResponse = $this->postJson(self::ADMIN_COLLAS_URL . '/invitations')
            ->assertCreated()
            ->assertJsonPath('message', __('colla_links.invitation_generated'));

        $code = (string) $inviteResponse->json('data.formatted_code');
        $this->assertMatchesRegularExpression('/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}$/', $code);

        $handshakeResponse = $this->postJson(self::HANDSHAKE_URL, [
            'code' => strtolower($code),
            'api_url' => 'https://colla-amiga.cat/',
            'name' => 'Colla Amiga',
            'logo_url' => '/storage/branding/logo.webp',
        ])->assertCreated();

        $this->assertNotEmpty($handshakeResponse->json('data.shared_secret'));
        $this->assertDatabaseHas('trusted_collas', [
            'api_url' => 'https://colla-amiga.cat',
            'name' => 'Colla Amiga',
            'can_send' => true,
            'can_receive' => true,
        ]);

        // Reusing the same code must fail
        $this->postJson(self::HANDSHAKE_URL, [
            'code' => $code,
            'api_url' => 'https://altra-colla.cat',
            'name' => 'Altra Colla',
        ])->assertUnprocessable();
    }

    public function test_expired_invitation_code_is_rejected(): void {
        TrustedCollaInvitation::create([
            'created_by' => $this->admin->id,
            'code_hash' => TrustedCollaInvitation::hashCode('K7M4PX'),
            'expires_at' => now()->subMinute(),
        ]);

        $this->postJson(self::HANDSHAKE_URL, [
            'code' => 'K7M-4PX',
            'api_url' => self::COLLA_B_URL,
            'name' => 'Colla B',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);
    }

    public function test_admin_can_preview_connect_update_and_unlink_trusted_colla(): void {
        Sanctum::actingAs($this->admin);

        Http::fake([
            self::COLLA_B_URL . '/api/branding' => Http::response([
                'data' => [
                    'colla_name' => self::DEMO_COLLA_NAME,
                    'logo_url' => self::DEMO_LOGO_PATH,
                    'primary_color' => '#123456',
                ],
            ], 200),
            self::COLLA_B_URL . self::HANDSHAKE_URL => Http::response([
                'data' => [
                    'name' => self::DEMO_COLLA_NAME,
                    'logo_url' => self::COLLA_B_URL . self::DEMO_LOGO_PATH,
                    'shared_secret' => str_repeat('a', 64),
                ],
            ], 201),
        ]);

        $this->postJson(self::ADMIN_COLLAS_URL . '/preview', [
            'api_url' => 'colla-b.cat/api/',
        ])->assertOk()
            ->assertJsonPath('data.name', self::DEMO_COLLA_NAME)
            ->assertJsonPath('data.api_url', self::COLLA_B_URL)
            ->assertJsonPath('data.logo_url', self::COLLA_B_URL . self::DEMO_LOGO_PATH);

        $connectResponse = $this->postJson(self::ADMIN_COLLAS_URL . '/connect', [
            'api_url' => 'colla-b.cat',
            'code' => 'K7M-4PX',
        ])->assertCreated()
            ->assertJsonPath('data.name', self::DEMO_COLLA_NAME)
            ->assertJsonMissingPath('data.shared_secret');

        $collaId = (int) $connectResponse->json('data.id');

        $this->getJson(self::ADMIN_COLLAS_URL)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonMissingPath('data.0.shared_secret');

        $this->putJson(self::ADMIN_COLLAS_URL . "/{$collaId}", [
            'can_send' => false,
            'can_receive' => true,
        ])->assertOk()
            ->assertJsonPath('data.can_send', false)
            ->assertJsonPath('data.can_receive', true);

        $this->deleteJson(self::ADMIN_COLLAS_URL . "/{$collaId}")
            ->assertOk()
            ->assertJsonPath('message', __('colla_links.colla_unlinked'));

        $this->assertDatabaseMissing('trusted_collas', ['id' => $collaId]);
    }

    public function test_creating_trobada_shares_signed_event_and_tolerates_partial_failures(): void {
        Sanctum::actingAs($this->admin);

        $okColla = TrustedColla::factory()->create([
            'name' => 'Colla OK',
            'api_url' => 'https://colla-ok.cat',
            'can_send' => true,
        ]);
        $failingColla = TrustedColla::factory()->create([
            'name' => 'Colla Caiguda',
            'api_url' => 'https://colla-down.cat',
            'can_send' => true,
        ]);
        $disabledColla = TrustedColla::factory()->create([
            'name' => 'Colla Sense Enviament',
            'api_url' => 'https://colla-disabled.cat',
            'can_send' => false,
        ]);

        Http::fake([
            'https://colla-ok.cat/api/colla-links/events' => Http::response(['data' => ['id' => 99]], 201),
            'https://colla-down.cat/api/colla-links/events' => Http::response(['message' => 'Server down'], 500),
        ]);

        $response = $this->postJson('/api/admin/events', [
            'type' => EventType::Trobada->value,
            'title' => 'Trobada de Festa Major',
            'start_date' => now()->addDays(10)->toIso8601String(),
            'location' => 'Plaça Major',
            'trusted_colla_ids' => [$okColla->id, $failingColla->id, $disabledColla->id],
        ])->assertCreated();

        $eventId = (int) $response->json('data.id');
        $deliveries = collect($response->json('shared_colla_deliveries'))->keyBy('colla_id');

        $this->assertCount(2, $deliveries);
        $this->assertSame('synced', $deliveries[$okColla->id]['status']);
        $this->assertSame('failed', $deliveries[$failingColla->id]['status']);
        $this->assertFalse($deliveries->has($disabledColla->id));

        $this->assertDatabaseHas('event_trusted_colla', [
            'event_id' => $eventId,
            'trusted_colla_id' => $okColla->id,
        ]);
        $this->assertDatabaseMissing('event_trusted_colla', [
            'event_id' => $eventId,
            'trusted_colla_id' => $failingColla->id,
        ]);

        Http::assertSent(fn ($request) => $request->url() === 'https://colla-ok.cat/api/colla-links/events'
            && $request->hasHeader('X-Colla-Signature')
            && $request->hasHeader('X-Colla-Timestamp')
            && $request->hasHeader('X-Colla-Url'));
    }

    public function test_colla_link_receive_event_verifies_hmac_permissions_and_stores_event_idempotently(): void {
        Storage::fake('public');

        $secret = str_repeat('b', 64);
        $sourceColla = TrustedColla::factory()->create([
            'name' => 'Colla Organitzadora',
            'api_url' => self::COLLA_ORG_URL,
            'shared_secret' => $secret,
            'can_receive' => true,
        ]);

        Http::fake([
            self::COLLA_ORG_URL . '/storage/events/poster.png' => Http::response(
                'fake-png-binary',
                200,
                ['Content-Type' => 'image/png'],
            ),
        ]);

        $payload = [
            'external_uid' => self::COLLA_ORG_EVENT_UID,
            'type' => EventType::Trobada->value,
            'title' => 'Trobada Convidada',
            'description' => 'Descripció compartida',
            'start_date' => now()->addDays(12)->toIso8601String(),
            'location' => 'Parc Central',
            'poster_url' => self::COLLA_ORG_URL . '/storage/events/poster.png',
        ];

        // Missing headers -> 401
        $this->postJson(self::COLLA_LINKS_EVENTS_URL, $payload)->assertUnauthorized();

        // Invalid signature -> 401
        $this->signedCollaLinkRequest(
            'POST',
            self::COLLA_LINKS_EVENTS_URL,
            self::COLLA_ORG_URL,
            $secret,
            $payload,
            'invalid-signature',
        )->assertUnauthorized();

        // Valid signed request -> 201 and stored with poster
        $firstResponse = $this->signedCollaLinkRequest(
            'POST',
            self::COLLA_LINKS_EVENTS_URL,
            self::COLLA_ORG_URL,
            $secret,
            $payload,
        )->assertCreated();

        $receivedId = (int) $firstResponse->json('data.id');
        $event = Event::query()->findOrFail($receivedId);

        $this->assertSame($sourceColla->id, $event->trusted_colla_id);
        $this->assertSame(self::COLLA_ORG_EVENT_UID, $event->external_uid);
        $this->assertNotNull($event->image);
        $this->assertTrue(Storage::disk('public')->exists(str_replace('/storage/', '', (string) $event->image)));

        // Duplicate delivery with same external_uid -> idempotent (no duplicate row)
        $this->signedCollaLinkRequest(
            'POST',
            self::COLLA_LINKS_EVENTS_URL,
            self::COLLA_ORG_URL,
            $secret,
            $payload,
        )->assertCreated()
            ->assertJsonPath('data.id', $receivedId);

        $this->assertSame(1, Event::query()->where('external_uid', self::COLLA_ORG_EVENT_UID)->count());

        // Non-trobada event type rejected by validation (422)
        $this->signedCollaLinkRequest(
            'POST',
            self::COLLA_LINKS_EVENTS_URL,
            self::COLLA_ORG_URL,
            $secret,
            [...$payload, 'type' => EventType::Assaig->value],
        )->assertUnprocessable()
            ->assertJsonValidationErrors(['type']);

        // Visible in GET /api/events with source_colla
        Sanctum::actingAs($this->admin);
        $this->getJson('/api/events')
            ->assertOk()
            ->assertJsonPath('data.0.source_colla.name', 'Colla Organitzadora');

        // When can_receive is disabled -> 403
        $sourceColla->update(['can_receive' => false]);
        $this->signedCollaLinkRequest(
            'POST',
            self::COLLA_LINKS_EVENTS_URL,
            self::COLLA_ORG_URL,
            $secret,
            $payload,
        )->assertForbidden();
    }

    public function test_admin_can_toggle_colla_links_enabled_and_disabled_blocks_handshake(): void {
        Sanctum::actingAs($this->admin);

        $this->getJson(self::ADMIN_COLLAS_URL)
            ->assertOk()
            ->assertJsonPath('meta.colla_links_enabled', true);

        $this->putJson(self::ADMIN_COLLAS_URL . '/settings', ['colla_links_enabled' => false])
            ->assertOk()
            ->assertJsonPath('data.colla_links_enabled', false);

        $this->getJson(self::ADMIN_COLLAS_URL)
            ->assertOk()
            ->assertJsonPath('meta.colla_links_enabled', false);

        $this->postJson(self::HANDSHAKE_URL, [
            'code' => 'K7M-4PX',
            'api_url' => self::COLLA_B_URL,
            'name' => 'Colla B',
        ])->assertForbidden();
    }

    public function test_admin_can_lazily_refresh_stale_linked_colla_branding(): void {
        Sanctum::actingAs($this->admin);

        $staleColla = TrustedColla::factory()->create([
            'name' => 'Nom Antic',
            'api_url' => 'https://colla-stale.cat',
            'primary_color' => null,
            'last_synced_at' => now()->subDays(2),
        ]);
        $orphanedColla = TrustedColla::factory()->create([
            'name' => 'Colla Desvinculada',
            'api_url' => 'https://colla-orphan.cat',
            'last_synced_at' => now()->subDays(2),
        ]);
        $downColla = TrustedColla::factory()->create([
            'name' => 'Colla Caiguda',
            'api_url' => 'https://colla-down.cat',
            'last_synced_at' => now()->subDays(2),
        ]);

        Http::fake([
            'https://colla-stale.cat/api/colla-links/status' => Http::response([
                'data' => [
                    'colla_name' => 'Nom Actualitzat',
                    'logo_url' => '/storage/branding/nou-logo.webp',
                    'primary_color' => '#a12b3c',
                ],
            ], 200),
            'https://colla-orphan.cat/api/colla-links/status' => Http::response(['message' => 'Unauthorized'], 401),
            'https://colla-down.cat/api/colla-links/status' => Http::response(['message' => 'Error'], 500),
        ]);

        $this->postJson(self::ADMIN_COLLAS_URL . '/refresh')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $staleColla->refresh();
        $this->assertSame('Nom Actualitzat', $staleColla->name);
        $this->assertSame('#a12b3c', $staleColla->primary_color);
        $this->assertDatabaseMissing('trusted_collas', ['id' => $orphanedColla->id]);
        $this->assertDatabaseHas('trusted_collas', ['id' => $downColla->id]);

        // Status endpoint itself requires valid HMAC signature
        $this->getJson('/api/colla-links/status')->assertUnauthorized();

        $this->signedCollaLinkRequest(
            'GET',
            '/api/colla-links/status',
            $staleColla->api_url,
            (string) $staleColla->shared_secret,
        )->assertOk()
            ->assertJsonStructure(['data' => ['colla_name', 'logo_url', 'primary_color']]);
    }

    public function test_unlinking_notifies_remote_colla_and_signed_unlink_removes_receiver_record(): void {
        Sanctum::actingAs($this->admin);

        $secret = str_repeat('c', 64);
        $colla = TrustedColla::factory()->create([
            'api_url' => 'https://colla-remota.cat',
            'shared_secret' => $secret,
        ]);

        Http::fake([
            'https://colla-remota.cat/api/colla-links/unlink' => Http::response(['message' => 'ok'], 200),
        ]);

        $this->deleteJson(self::ADMIN_COLLAS_URL . "/{$colla->id}")
            ->assertOk()
            ->assertJsonPath('message', __('colla_links.colla_unlinked'));

        $this->assertDatabaseMissing('trusted_collas', ['id' => $colla->id]);
        Http::assertSent(fn ($request) => $request->method() === 'DELETE'
            && $request->url() === 'https://colla-remota.cat/api/colla-links/unlink'
            && $request->hasHeader('X-Colla-Signature')
            && $request->hasHeader('X-Colla-Timestamp')
            && $request->hasHeader('X-Colla-Url'));

        // Receiver side: unsigned request rejected (401), signed request deletes record (200)
        $receiverRecord = TrustedColla::factory()->create([
            'api_url' => 'https://colla-origen.cat',
            'shared_secret' => $secret,
        ]);

        $this->deleteJson('/api/colla-links/unlink')->assertUnauthorized();

        $this->signedCollaLinkRequest(
            'DELETE',
            '/api/colla-links/unlink',
            'https://colla-origen.cat',
            $secret,
        )->assertOk()
            ->assertJsonPath('message', __('colla_links.colla_unlinked'));

        $this->assertDatabaseMissing('trusted_collas', ['id' => $receiverRecord->id]);
    }

    public function test_removing_colla_or_deleting_event_propagates_signed_delete_and_receiver_deletes_event(): void {
        Sanctum::actingAs($this->admin);

        $collaA = TrustedColla::factory()->create(['api_url' => self::COLLA_A_URL]);
        $collaB = TrustedColla::factory()->create(['api_url' => self::COLLA_B_URL]);

        $event = Event::factory()->create([
            'user_id' => $this->admin->id,
            'type' => EventType::Trobada,
        ]);
        $event->sharedCollas()->attach([$collaA->id, $collaB->id]);

        Http::fake([
            self::COLLA_A_URL . self::COLLA_LINKS_EVENTS_URL => Http::response(['data' => ['id' => 11]], 200),
            self::COLLA_B_URL . self::COLLA_LINKS_EVENTS_URL => Http::response(['message' => 'deleted'], 200),
        ]);

        // Editing event removing collaB sends DELETE to collaB
        $this->putJson("/api/admin/events/{$event->id}", [
            'type' => EventType::Trobada->value,
            'title' => $event->title,
            'start_date' => $event->start_date->toIso8601String(),
            'location' => $event->location,
            'trusted_colla_ids' => [$collaA->id],
        ])->assertOk()
            ->assertJsonPath('data.shared_colla_ids', [$collaA->id]);

        Http::assertSent(fn ($request) => $request->method() === 'DELETE'
            && $request->url() === self::COLLA_B_URL . self::COLLA_LINKS_EVENTS_URL
            && $request->hasHeader('X-Colla-Signature'));

        // Deleting event sends DELETE to remaining shared collaA
        $this->deleteJson("/api/admin/events/{$event->id}")->assertOk();

        Http::assertSent(fn ($request) => $request->method() === 'DELETE'
            && $request->url() === self::COLLA_A_URL . self::COLLA_LINKS_EVENTS_URL
            && $request->hasHeader('X-Colla-Signature'));

        // Receiver side: unsigned DELETE rejected (401), signed DELETE removes shared event
        $secret = str_repeat('d', 64);
        $sourceColla = TrustedColla::factory()->create([
            'api_url' => 'https://colla-src.cat',
            'shared_secret' => $secret,
        ]);
        $receivedEvent = Event::factory()->create([
            'trusted_colla_id' => $sourceColla->id,
            'external_uid' => 'https://colla-src.cat#event-55',
        ]);

        $deletePayload = ['external_uid' => 'https://colla-src.cat#event-55'];
        $this->deleteJson(self::COLLA_LINKS_EVENTS_URL, $deletePayload)->assertUnauthorized();

        $this->signedCollaLinkRequest(
            'DELETE',
            self::COLLA_LINKS_EVENTS_URL,
            'https://colla-src.cat',
            $secret,
            $deletePayload,
        )->assertOk();

        $this->assertDatabaseMissing('events', ['id' => $receivedEvent->id]);
    }

    /**
     * Send an HMAC-SHA256 signed colla-link request to a local endpoint.
     *
     * @param  array<string, mixed>|null  $payload
     * @return TestResponse<Response>
     */
    private function signedCollaLinkRequest(
        string $method,
        string $uri,
        string $collaUrl,
        string $secret,
        ?array $payload = null,
        ?string $signatureOverride = null,
    ): TestResponse {
        $rawBody = $payload !== null ? (string) json_encode($payload) : '';
        $timestamp = (string) now()->getTimestamp();
        $signature = $signatureOverride ?? app(CollaLinkService::class)->computeSignature($secret, $rawBody, $timestamp);

        $server = [
            'HTTP_ACCEPT' => CollaLinkService::JSON_CONTENT_TYPE,
            'HTTP_X_COLLA_URL' => $collaUrl,
            'HTTP_X_COLLA_TIMESTAMP' => $timestamp,
            'HTTP_X_COLLA_SIGNATURE' => $signature,
        ];

        if ($payload !== null) {
            $server['CONTENT_TYPE'] = CollaLinkService::JSON_CONTENT_TYPE;
        }

        return $this->call($method, $uri, [], [], [], $server, $rawBody !== '' ? $rawBody : null);
    }
}
