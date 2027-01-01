<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\TrustedCollaResource;
use App\Models\TrustedColla;
use App\Services\CollaLinkService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TrustedCollaController extends Controller {
    public function __construct(private readonly CollaLinkService $collaLinkService) {}

    /**
     * List all linked colles ordered alphabetically.
     */
    public function index(): JsonResponse {
        $collas = TrustedColla::query()->orderBy('name')->get();

        return response()->json([
            'data' => TrustedCollaResource::collection($collas)->resolve(),
            'meta' => [
                'colla_links_enabled' => $this->collaLinkService->isCollaLinksEnabled(),
            ],
        ]);
    }

    /**
     * Enable or disable colla links for this instance.
     */
    public function updateSettings(Request $request): JsonResponse {
        $validated = $request->validate([
            'colla_links_enabled' => ['required', 'boolean'],
        ]);

        $enabled = $this->collaLinkService->setCollaLinksEnabled((bool) $validated['colla_links_enabled']);

        return response()->json([
            'message' => __('colla_links.settings_updated'),
            'data' => ['colla_links_enabled' => $enabled],
        ]);
    }

    /**
     * Refresh branding metadata (name, logo, primary color) for stale linked colles.
     */
    public function refresh(Request $request): JsonResponse {
        $collas = $this->collaLinkService->refreshCollasBranding($request->getSchemeAndHttpHost());

        return response()->json([
            'data' => TrustedCollaResource::collection($collas)->resolve(),
        ]);
    }

    /**
     * Generate a temporary single-use 6-character invitation code.
     */
    public function createInvitation(Request $request): JsonResponse {
        $invitation = $this->collaLinkService->generateInvitation(
            $request->user(),
            $request->getSchemeAndHttpHost(),
        );

        return response()->json([
            'message' => __('colla_links.invitation_generated'),
            'data' => $invitation,
        ], 201);
    }

    /**
     * Validate a remote colla URL and return its public branding preview.
     */
    public function preview(Request $request): JsonResponse {
        $validated = $request->validate([
            'api_url' => ['required', 'string', 'max:255'],
        ]);

        $preview = $this->collaLinkService->previewColla(
            (string) $validated['api_url'],
            $request->getSchemeAndHttpHost(),
        );

        return response()->json(['data' => $preview]);
    }

    /**
     * Link a remote colla using its URL and a single-use invitation code.
     */
    public function connect(Request $request): JsonResponse {
        $validated = $request->validate([
            'api_url' => ['required', 'string', 'max:255'],
            'code' => ['required', 'string', 'max:20'],
        ]);

        $colla = $this->collaLinkService->connectToColla(
            (string) $validated['api_url'],
            (string) $validated['code'],
            $request->getSchemeAndHttpHost(),
        );

        return response()->json([
            'message' => __('colla_links.colla_linked'),
            'data' => (new TrustedCollaResource($colla))->resolve(),
        ], 201);
    }

    /**
     * Update send/receive permissions for a linked colla.
     */
    public function update(Request $request, TrustedColla $trustedColla): JsonResponse {
        $validated = $request->validate([
            'can_send' => ['sometimes', 'boolean'],
            'can_receive' => ['sometimes', 'boolean'],
        ]);

        $trustedColla->update($validated);

        return response()->json([
            'message' => __('colla_links.colla_updated'),
            'data' => (new TrustedCollaResource($trustedColla))->resolve(),
        ]);
    }

    /**
     * Unlink a trusted colla bilaterally (best-effort remote notification + local delete).
     */
    public function destroy(Request $request, TrustedColla $trustedColla): JsonResponse {
        $this->collaLinkService->unlinkColla($trustedColla, $request->getSchemeAndHttpHost());

        return response()->json(['message' => __('colla_links.colla_unlinked')]);
    }
}
