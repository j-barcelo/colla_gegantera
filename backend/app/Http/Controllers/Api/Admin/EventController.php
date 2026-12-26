<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\EventType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Admin\StoreEventRequest;
use App\Http\Requests\Api\Admin\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Services\EventService;
use App\Services\SharedEventService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class EventController extends Controller {
    public function __construct(
        private readonly EventService $eventService,
        private readonly SharedEventService $sharedEventService,
    ) {}

    /**
     * Store a newly created event from the admin panel.
     */
    public function store(StoreEventRequest $request): JsonResponse {
        $validated = $request->validated();
        $event = $this->eventService->createEvent(
            $request->user(),
            $validated,
            $request->file('image'),
        );

        $trustedCollaIds = $this->extractTrustedCollaIds($validated);
        $sharedCollaDeliveries = $this->sharedEventService->shareEventWithCollas(
            $event,
            $trustedCollaIds,
            $request->getSchemeAndHttpHost(),
        );

        if ($trustedCollaIds !== []) $event->load('sharedCollas:id,name');

        return response()->json([
            'message' => __('events.event_created'),
            'data' => (new EventResource($event))->resolve(),
            'shared_colla_deliveries' => $sharedCollaDeliveries,
        ], 201);
    }

    /**
     * Update an existing event from the admin panel.
     */
    public function update(UpdateEventRequest $request, Event $event): JsonResponse {
        $validated = $request->validated();
        $updated = $this->eventService->updateEvent(
            $event,
            $request->user(),
            $validated,
            $request->file('image'),
        );

        $sharedCollaDeliveries = [];
        if ($updated->type === EventType::Trobada && $request->has('trusted_colla_ids')) {
            $sharedCollaDeliveries = $this->sharedEventService->syncSharedCollas(
                $updated,
                $this->extractTrustedCollaIds($validated),
                $request->getSchemeAndHttpHost(),
            );
            $updated->load('sharedCollas:id,name');
        }

        return response()->json([
            'message' => __('events.event_updated'),
            'data' => (new EventResource($updated))->resolve(),
            'shared_colla_deliveries' => $sharedCollaDeliveries,
        ]);
    }

    /**
     * Delete an event from the admin panel and revoke it from any shared collas.
     */
    public function destroy(Request $request, Event $event): JsonResponse {
        Gate::authorize('delete', $event);

        $this->sharedEventService->revokeEventFromCollas($event, null, $request->getSchemeAndHttpHost());
        $this->eventService->deleteEvent($event);

        return response()->json(['message' => __('events.event_deleted')]);
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<int, int>
     */
    private function extractTrustedCollaIds(array $validated): array {
        return array_map('intval', (array) ($validated['trusted_colla_ids'] ?? []));
    }
}
