<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Admin\StoreEventRequest;
use App\Http\Requests\Api\Admin\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Services\EventService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class EventController extends Controller {
    public function __construct(private readonly EventService $eventService) {}

    /**
     * Store a newly created event from the admin panel.
     */
    public function store(StoreEventRequest $request): JsonResponse {
        $event = $this->eventService->createEvent(
            $request->user(),
            $request->validated(),
            $request->file('image'),
        );

        return response()->json([
            'message' => __('events.event_created'),
            'data' => (new EventResource($event))->resolve(),
        ], 201);
    }

    /**
     * Update an existing event from the admin panel.
     */
    public function update(UpdateEventRequest $request, Event $event): JsonResponse {
        $updated = $this->eventService->updateEvent(
            $event,
            $request->user(),
            $request->validated(),
            $request->file('image'),
        );

        return response()->json([
            'message' => __('events.event_updated'),
            'data' => (new EventResource($updated))->resolve(),
        ]);
    }

    /**
     * Delete an event from the admin panel.
     */
    public function destroy(Event $event): JsonResponse {
        Gate::authorize('delete', $event);

        $this->eventService->deleteEvent($event);

        return response()->json(['message' => __('events.event_deleted')]);
    }
}
