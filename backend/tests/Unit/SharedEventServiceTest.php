<?php

namespace Tests\Unit;

use App\Enums\EventType;
use App\Models\Event;
use App\Models\TrustedColla;
use App\Services\CollaLinkService;
use App\Services\SharedEventService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class SharedEventServiceTest extends TestCase {
    use RefreshDatabase;

    private CollaLinkService $linkService;

    private SharedEventService $service;

    protected function setUp(): void {
        parent::setUp();
        $this->linkService = app(CollaLinkService::class);
        $this->service = app(SharedEventService::class);
    }

    public function test_share_event_returns_empty_for_disabled_links_non_trobada_or_empty_ids(): void {
        $colla = TrustedColla::factory()->create(['can_send' => true]);
        $trobada = Event::factory()->create(['type' => EventType::Trobada]);
        $assaig = Event::factory()->create(['type' => EventType::Assaig]);

        $this->assertSame([], $this->service->shareEventWithCollas($trobada, []));
        $this->assertSame([], $this->service->shareEventWithCollas($assaig, [$colla->id]));

        $this->linkService->setCollaLinksEnabled(false);
        $this->assertSame([], $this->service->shareEventWithCollas($trobada, [$colla->id]));
    }

    public function test_share_event_sends_full_payload_and_handles_http_and_connection_errors(): void {
        config(['app.url' => 'https://self.cat']);

        $okColla = TrustedColla::factory()->create(['name' => 'OK', 'api_url' => 'https://ok.cat', 'can_send' => true]);
        $errColla = TrustedColla::factory()->create(['name' => 'Err', 'api_url' => 'https://err.cat', 'can_send' => true]);
        $downColla = TrustedColla::factory()->create(['name' => 'Down', 'api_url' => 'https://down.cat', 'can_send' => true]);

        $event = Event::factory()->create([
            'type' => EventType::Trobada,
            'title' => 'Trobada Completa',
            'description' => 'Descripció',
            'start_date' => now()->addDays(5),
            'end_date' => now()->addDays(5)->addHours(3),
            'attendance_deadline' => now()->addDays(3),
            'location' => 'Plaça Nova',
            'address' => 'Carrer Major 1',
            'map_url' => 'https://maps.example/1',
            'itinerary' => [['time' => '10:00', 'description' => 'Plantada']],
            'image' => '/storage/events/cartell.webp',
        ]);

        Http::fake([
            'https://ok.cat/api/colla-links/events' => Http::response(['data' => ['id' => 1]], 201),
            'https://err.cat/api/colla-links/events' => Http::response([], 502),
            'https://down.cat/api/colla-links/events' => fn () => throw new ConnectionException(''),
        ]);

        $results = $this->service->shareEventWithCollas($event, [$okColla->id, $okColla->id, $errColla->id, $downColla->id]);
        $byId = collect($results)->keyBy('colla_id');

        $this->assertSame('OK', $byId[$okColla->id]['colla_name']);
        $this->assertSame('synced', $byId[$okColla->id]['status']);
        $this->assertNull($byId[$okColla->id]['error']);
        $this->assertNotNull($okColla->fresh()->last_synced_at);
        $this->assertSame('Err', $byId[$errColla->id]['colla_name']);
        $this->assertSame('failed', $byId[$errColla->id]['status']);
        $this->assertSame('HTTP 502', $byId[$errColla->id]['error']);
        $this->assertSame('Down', $byId[$downColla->id]['colla_name']);
        $this->assertSame('failed', $byId[$downColla->id]['status']);
        $this->assertSame(__('colla_links.unreachable_colla'), $byId[$downColla->id]['error']);

        Http::assertSent(function ($request) use ($event) {
            if ($request->url() !== 'https://ok.cat/api/colla-links/events') return false;
            $body = json_decode($request->body(), true);

            return $body['external_uid'] === "https://self.cat#event-{$event->id}"
                && $body['type'] === EventType::Trobada->value
                && $body['title'] === 'Trobada Completa'
                && $body['description'] === 'Descripció'
                && $body['start_date'] === $event->start_date?->toIso8601String()
                && $body['end_date'] === $event->end_date?->toIso8601String()
                && $body['attendance_deadline'] === $event->attendance_deadline?->toIso8601String()
                && $body['location'] === 'Plaça Nova'
                && $body['address'] === 'Carrer Major 1'
                && $body['map_url'] === 'https://maps.example/1'
                && $body['itinerary'] === [['time' => '10:00', 'description' => 'Plantada']]
                && $body['poster_url'] === 'https://self.cat/storage/events/cartell.webp';
        });
    }

    public function test_sync_and_revoke_and_delete_received_event(): void {
        Storage::fake('public');
        config(['app.url' => 'https://self.cat']);

        $collaA = TrustedColla::factory()->create(['api_url' => 'https://a.cat', 'can_send' => true]);
        $collaB = TrustedColla::factory()->create(['api_url' => 'https://b.cat', 'can_send' => true]);
        $event = Event::factory()->create(['type' => EventType::Trobada]);
        $event->sharedCollas()->attach([$collaA->id, $collaB->id]);

        Http::fake([
            'https://a.cat/api/colla-links/events' => Http::response(['data' => ['id' => 1]], 200),
            'https://b.cat/api/colla-links/events' => fn () => throw new ConnectionException('Down'),
        ]);

        // Keeping collaA and removing collaB revokes only collaB and re-syncs collaA
        $partial = $this->service->syncSharedCollas($event, [$collaA->id]);
        $this->assertCount(1, $partial);
        $this->assertSame($collaA->id, $partial[0]['colla_id']);
        $this->assertSame([$collaA->id], $event->sharedCollas()->pluck('trusted_collas.id')->all());

        // Removing remaining collaA revokes and detaches it
        $this->assertSame([], $this->service->syncSharedCollas($event, []));
        $this->assertSame(0, $event->sharedCollas()->count());

        Http::assertSent(fn ($req) => $req->method() === 'DELETE'
            && $req->url() === 'https://a.cat/api/colla-links/events'
            && json_decode($req->body(), true) === ['external_uid' => "https://self.cat#event-{$event->id}"]);

        // deleteReceivedEvent returns false when missing, true and deletes poster when present
        $this->assertFalse($this->service->deleteReceivedEvent($collaA, 'missing-uid'));

        Storage::disk('public')->put('events/received.png', 'img');
        $received = Event::factory()->create([
            'trusted_colla_id' => $collaA->id,
            'external_uid' => 'https://a.cat#event-7',
            'image' => '/storage/events/received.png',
        ]);

        $this->assertTrue($this->service->deleteReceivedEvent($collaA, 'https://a.cat#event-7'));
        $this->assertDatabaseMissing('events', ['id' => $received->id]);
        Storage::disk('public')->assertMissing('events/received.png');
    }

    public function test_receive_event_enforces_permissions_and_validates_poster_downloads(): void {
        Storage::fake('public');

        $source = TrustedColla::factory()->create(['api_url' => 'https://org.cat', 'can_receive' => false]);

        try {
            $this->service->receiveEvent($source, ['external_uid' => 'u1', 'title' => 'T', 'start_date' => now()->toIso8601String(), 'location' => 'L']);
            $this->fail('Expected 403 when can_receive is false');
        } catch (HttpException $e) {
            $this->assertSame(403, $e->getStatusCode());
        }

        $source->update(['can_receive' => true]);
        $this->linkService->setCollaLinksEnabled(false);

        try {
            $this->service->receiveEvent($source, ['external_uid' => 'u1', 'title' => 'T', 'start_date' => now()->toIso8601String(), 'location' => 'L']);
            $this->fail('Expected 403 when colla links disabled');
        } catch (HttpException $e) {
            $this->assertSame(403, $e->getStatusCode());
        }

        $this->linkService->setCollaLinksEnabled(true);

        Http::fake([
            'https://org.cat/bad.txt' => Http::response('not-an-image', 200, ['Content-Type' => 'text/plain']),
            'https://org.cat/empty.png' => Http::response('', 200, ['Content-Type' => 'IMAGE/PNG']),
            'https://org.cat/good.webp' => Http::response('webp-bytes', 200, ['Content-Type' => ' IMAGE/WEBP ; charset=binary']),
        ]);

        // Unsupported MIME leaves image null
        $ev1 = $this->service->receiveEvent($source, [
            'external_uid' => 'https://org.cat#e1',
            'title' => 'Event 1',
            'description' => 'Desc 1',
            'start_date' => now()->addDay()->toIso8601String(),
            'end_date' => now()->addDay()->addHour()->toIso8601String(),
            'attendance_deadline' => now()->addHours(12)->toIso8601String(),
            'location' => 'Lloc 1',
            'address' => 'Adreça 1',
            'map_url' => 'https://maps.example/e1',
            'itinerary' => [['time' => '09:00', 'description' => 'Inici']],
            'poster_url' => '  https://org.cat/bad.txt  ',
        ]);

        $this->assertSame(EventType::Trobada, $ev1->type);
        $this->assertNull($ev1->image);
        $this->assertTrue($ev1->is_public);
        $this->assertSame('Adreça 1', $ev1->address);
        $this->assertNotNull($source->fresh()->last_synced_at);

        // Empty image body is rejected
        $evEmpty = $this->service->receiveEvent($source, [
            'external_uid' => 'https://org.cat#e-empty',
            'title' => 'Event Empty Poster',
            'start_date' => now()->addDay()->toIso8601String(),
            'location' => 'Lloc',
            'poster_url' => 'https://org.cat/empty.png',
        ]);
        $this->assertNull($evEmpty->image);

        // Valid WebP downloads and stores poster; subsequent update keeps existing image without re-downloading
        $ev2 = $this->service->receiveEvent($source, [
            'external_uid' => 'https://org.cat#e2',
            'title' => 'Event 2',
            'start_date' => now()->addDay()->toIso8601String(),
            'location' => 'Lloc 2',
            'poster_url' => 'https://org.cat/good.webp',
        ]);

        $this->assertNotNull($ev2->image);
        $this->assertStringEndsWith('.webp', (string) $ev2->image);

        $ev2Updated = $this->service->receiveEvent($source, [
            'external_uid' => 'https://org.cat#e2',
            'title' => 'Event 2 Actualitzat',
            'start_date' => now()->addDay()->toIso8601String(),
            'location' => 'Lloc 2',
            'poster_url' => 'https://org.cat/bad.txt',
        ]);
        $this->assertSame($ev2->image, $ev2Updated->image);
    }
}
