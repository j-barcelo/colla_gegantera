<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CollaLink\HandshakeRequest;
use App\Http\Requests\Api\CollaLink\ReceiveSharedEventRequest;
use App\Models\TrustedColla;
use App\Services\CollaLinkService;
use App\Services\SharedEventService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CollaLinkController extends Controller {
    public function __construct(
        private readonly CollaLinkService $collaLinkService,
        private readonly SharedEventService $sharedEventService,
    ) {}

    /**
     * Accept a bilateral linking handshake from another colla instance.
     */
    public function handshake(HandshakeRequest $request): JsonResponse {
        $validated = $request->validated();

        $result = $this->collaLinkService->acceptHandshake(
            (string) $validated['code'],
            (string) $validated['api_url'],
            (string) $validated['name'],
            is_string($validated['logo_url'] ?? null) ? $validated['logo_url'] : null,
            is_string($validated['primary_color'] ?? null) ? $validated['primary_color'] : null,
            $request->getSchemeAndHttpHost(),
        );

        return response()->json([
            'message' => __('colla_links.colla_linked'),
            'data' => [
                'name' => $result['local_name'],
                'logo_url' => $result['local_logo_url'],
                'primary_color' => $result['local_primary_color'],
                'shared_secret' => $result['shared_secret'],
            ],
        ], 201);
    }

    /**
     * Return local branding for an authenticated remote colla (verifies link is still active).
     */
    public function status(Request $request): JsonResponse {
        return response()->json([
            'data' => $this->collaLinkService->getLocalBrandingSnapshot($request->getSchemeAndHttpHost()),
        ]);
    }

    /**
     * Receive a shared trobada event signed by a linked colla.
     */
    public function receiveEvent(ReceiveSharedEventRequest $request): JsonResponse {
        /** @var TrustedColla $sourceColla */
        $sourceColla = $request->attributes->get('trusted_colla');

        $event = $this->sharedEventService->receiveEvent($sourceColla, $request->validated());

        return response()->json([
            'message' => __('colla_links.event_received'),
            'data' => ['id' => $event->id],
        ], 201);
    }

    /**
     * Delete a previously received shared event identified by external_uid.
     */
    public function deleteEvent(Request $request): JsonResponse {
        $validated = $request->validate([
            'external_uid' => ['required', 'string', 'max:150'],
        ]);

        /** @var TrustedColla $sourceColla */
        $sourceColla = $request->attributes->get('trusted_colla');

        $this->sharedEventService->deleteReceivedEvent($sourceColla, (string) $validated['external_uid']);

        return response()->json(['message' => __('events.event_deleted')]);
    }

    /**
     * Remove the verified remote colla link when requested by that colla.
     */
    public function unlink(Request $request): JsonResponse {
        /** @var TrustedColla $sourceColla */
        $sourceColla = $request->attributes->get('trusted_colla');

        $sourceColla->delete();

        return response()->json(['message' => __('colla_links.colla_unlinked')]);
    }
}
