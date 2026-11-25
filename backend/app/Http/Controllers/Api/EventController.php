<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ListEventsRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Services\EventService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EventController extends Controller {
    public function __construct(private readonly EventService $eventService) {}

    /**
     * Display a listing of upcoming events with attendance counts.
     */
    public function index(ListEventsRequest $request): JsonResponse {
        $events = $this->eventService->listForUser($request->user(), $request->validated());

        return response()->json(['data' => EventResource::collection($events)->resolve()]);
    }

    /**
     * Display the specified event with attendance counts.
     */
    public function show(Request $request, Event $event): JsonResponse {
        $loaded = $this->eventService->loadEventForUser($event, $request->user());

        return response()->json(['data' => (new EventResource($loaded))->resolve()]);
    }
}
