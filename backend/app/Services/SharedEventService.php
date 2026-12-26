<?php

namespace App\Services;

use App\Enums\EventType;
use App\Models\Event;
use App\Models\TrustedColla;
use App\Support\PublicStorage;
use App\Support\TrustedCollaUrlValidator;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class SharedEventService {
    private const int OUTBOUND_TIMEOUT_SECONDS = 5;

    private const int REVOKE_TIMEOUT_SECONDS = 3;

    private const int MAX_POSTER_BYTES = 5_242_880;

    /**
     * @var array<string, string>
     */
    private const array ALLOWED_IMAGE_MIME_EXTENSIONS = [
        'image/webp' => 'webp',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
    ];

    public function __construct(
        private readonly CollaLinkService $collaLinkService,
        private readonly TrustedCollaUrlValidator $urlValidator,
    ) {}

    /**
     * Send a newly created trobada event to the selected trusted collas.
     * Partial failures never fail local event creation; successful deliveries are recorded in event_trusted_colla.
     *
     * @param  array<int, int>  $trustedCollaIds
     * @return array<int, array{colla_id: int, colla_name: string, status: string, error: ?string}>
     */
    public function shareEventWithCollas(Event $event, array $trustedCollaIds, ?string $requestBaseUrl = null): array {
        if (!$this->collaLinkService->isCollaLinksEnabled() || $event->type !== EventType::Trobada || $trustedCollaIds === []) {
            return [];
        }

        $selfUrl = $this->collaLinkService->resolveSelfUrl($requestBaseUrl);
        $collas = TrustedColla::query()
            ->whereIn('id', array_values(array_unique($trustedCollaIds)))
            ->where('can_send', true)
            ->get();

        $payload = [
            'external_uid' => "{$selfUrl}#event-{$event->id}",
            'type' => EventType::Trobada->value,
            'title' => $event->title,
            'description' => $event->description,
            'start_date' => $event->start_date?->toIso8601String(),
            'end_date' => $event->end_date?->toIso8601String(),
            'attendance_deadline' => $event->attendance_deadline?->toIso8601String(),
            'location' => $event->location,
            'address' => $event->address,
            'map_url' => $event->map_url,
            'itinerary' => $event->itinerary ?? [],
            'poster_url' => $this->collaLinkService->resolveRemoteAssetUrl($selfUrl, $event->image),
        ];

        $rawBody = (string) json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $results = [];

        foreach ($collas as $colla) {
            $results[] = $this->dispatchEventToColla($event, $colla, $selfUrl, $rawBody);
        }

        return $results;
    }

    /**
     * Synchronize the linked collas selected for an existing trobada event (detaching removed ones and sending to selected).
     *
     * @param  array<int, int>  $trustedCollaIds
     * @return array<int, array{colla_id: int, colla_name: string, status: string, error: ?string}>
     */
    public function syncSharedCollas(Event $event, array $trustedCollaIds, ?string $requestBaseUrl = null): array {
        $uniqueIds = array_values(array_unique($trustedCollaIds));

        $existingIds = $event->sharedCollas()->pluck('trusted_collas.id')->map(fn ($id): int => (int) $id)->all();
        $removedIds = array_values(array_diff($existingIds, $uniqueIds));
        if ($removedIds !== []) {
            $this->revokeEventFromCollas($event, $removedIds, $requestBaseUrl);
            $event->sharedCollas()->detach($removedIds);
        }

        if ($uniqueIds === []) return [];

        return $this->shareEventWithCollas($event, $uniqueIds, $requestBaseUrl);
    }

    /**
     * Send best-effort signed DELETE /api/colla-links/events requests for a local event.
     * When $trustedCollaIds is null, revokes from all collas the event was shared with.
     *
     * @param  array<int, int>|null  $trustedCollaIds
     */
    public function revokeEventFromCollas(Event $event, ?array $trustedCollaIds = null, ?string $requestBaseUrl = null): void {
        $targetIds = $trustedCollaIds ?? $event->sharedCollas()
            ->pluck('trusted_collas.id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        if ($targetIds === []) return;

        $selfUrl = $this->collaLinkService->resolveSelfUrl($requestBaseUrl);
        $rawBody = (string) json_encode(
            ['external_uid' => "{$selfUrl}#event-{$event->id}"],
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE,
        );
        $timestamp = (string) now()->getTimestamp();

        $collas = TrustedColla::query()
            ->whereIn('id', array_values(array_unique($targetIds)))
            ->get();

        foreach ($collas as $colla) {
            try {
                Http::timeout(self::REVOKE_TIMEOUT_SECONDS)
                    ->withHeaders($this->collaLinkService->signedHeaders($colla, $selfUrl, $rawBody, $timestamp))
                    ->withBody($rawBody, CollaLinkService::JSON_CONTENT_TYPE)
                    ->delete("{$colla->api_url}/api/colla-links/events");
            } catch (Throwable) {
                // Best-effort remote deletion: local action always proceeds
            }
        }
    }

    /**
     * Delete a previously received shared event (and its local poster) if it exists.
     */
    public function deleteReceivedEvent(TrustedColla $sourceColla, string $externalUid): bool {
        $event = Event::query()
            ->where('trusted_colla_id', $sourceColla->id)
            ->where('external_uid', $externalUid)
            ->first();

        if (!$event) return false;

        PublicStorage::delete($event->image);
        $event->delete();

        return true;
    }

    /**
     * Receive and store (idempotently) a shared trobada event from a verified TrustedColla.
     *
     * @param  array<string, mixed>  $data
     */
    public function receiveEvent(TrustedColla $sourceColla, array $data): Event {
        if (!$this->collaLinkService->isCollaLinksEnabled()) {
            throw new HttpException(403, __('colla_links.colla_links_disabled'));
        }

        if (!$sourceColla->can_receive) {
            throw new HttpException(403, __('colla_links.receiving_disabled'));
        }

        $event = Event::query()->firstOrNew([
            'trusted_colla_id' => $sourceColla->id,
            'external_uid' => (string) $data['external_uid'],
        ]);

        $imagePath = $event->image;
        $posterUrl = is_string($data['poster_url'] ?? null) ? trim($data['poster_url']) : '';
        if ($posterUrl !== '' && $imagePath === null) {
            $imagePath = $this->downloadRemotePoster($posterUrl);
        }

        $event->fill([
            'type' => EventType::Trobada->value,
            'title' => (string) $data['title'],
            'description' => $data['description'] ?? null,
            'image' => $imagePath,
            'itinerary' => is_array($data['itinerary'] ?? null) ? $data['itinerary'] : [],
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'] ?? null,
            'attendance_deadline' => $data['attendance_deadline'] ?? null,
            'location' => (string) $data['location'],
            'address' => $data['address'] ?? null,
            'map_url' => $data['map_url'] ?? null,
            'is_public' => true,
        ]);
        $event->save();

        $sourceColla->update(['last_synced_at' => now()]);

        return $event;
    }

    /**
     * @return array{colla_id: int, colla_name: string, status: string, error: ?string}
     */
    private function dispatchEventToColla(Event $event, TrustedColla $colla, string $selfUrl, string $rawBody): array {
        try {
            $response = Http::timeout(self::OUTBOUND_TIMEOUT_SECONDS)
                ->withHeaders($this->collaLinkService->signedHeaders($colla, $selfUrl, $rawBody))
                ->withBody($rawBody, CollaLinkService::JSON_CONTENT_TYPE)
                ->post("{$colla->api_url}/api/colla-links/events");

            if ($response->successful()) {
                $event->sharedCollas()->syncWithoutDetaching([$colla->id]);
                $colla->update(['last_synced_at' => now()]);

                return [
                    'colla_id' => $colla->id,
                    'colla_name' => $colla->name,
                    'status' => 'synced',
                    'error' => null,
                ];
            }

            $errorMessage = (string) ($response->json('message') ?: "HTTP {$response->status()}");
        } catch (Throwable $exception) {
            $errorMessage = $exception->getMessage() ?: __('colla_links.unreachable_colla');
        }

        return [
            'colla_id' => $colla->id,
            'colla_name' => $colla->name,
            'status' => 'failed',
            'error' => $errorMessage,
        ];
    }

    private function downloadRemotePoster(string $posterUrl): ?string {
        try {
            $validatedUrl = $this->urlValidator->validateOutboundUrl($posterUrl);
            $response = Http::timeout(self::OUTBOUND_TIMEOUT_SECONDS)->get($validatedUrl);
            $contentType = strtolower(trim(explode(';', (string) $response->header('Content-Type'))[0]));
            $extension = $response->ok() ? (self::ALLOWED_IMAGE_MIME_EXTENSIONS[$contentType] ?? null) : null;
            $body = $extension !== null ? $response->body() : '';

            if ($extension === null || $body === '' || strlen($body) > self::MAX_POSTER_BYTES) {
                return null;
            }

            return PublicStorage::storeContent($body, 'events', $extension);
        } catch (Throwable) {
            return null;
        }
    }
}
