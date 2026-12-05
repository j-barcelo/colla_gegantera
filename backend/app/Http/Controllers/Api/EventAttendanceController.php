<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\UpdateEventAttendanceRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Services\EventService;
use Illuminate\Http\JsonResponse;

class EventAttendanceController extends Controller {
    public function __construct(private readonly EventService $eventService) {}

    /**
     * Create or update the authenticated user's attendance for an event.
     */
    public function update(UpdateEventAttendanceRequest $request, Event $event): JsonResponse {
        $updatedEvent = $this->eventService->updateAttendance($event, $request->user(), $request->validated());

        return response()->json([
            'message' => __('events.attendance_updated'),
            'data' => (new EventResource($updatedEvent))->resolve(),
        ]);
    }
}
