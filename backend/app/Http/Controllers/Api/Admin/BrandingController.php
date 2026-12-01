<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Admin\UpdateBrandingRequest;
use App\Services\BrandingService;
use Illuminate\Http\JsonResponse;

class BrandingController extends Controller {
    /**
     * Update colla branding settings from the administration panel.
     */
    public function update(UpdateBrandingRequest $request, BrandingService $brandingService): JsonResponse {
        $validated = $request->validated();

        $branding = $brandingService->saveBranding(
            (string) $validated['colla_name'],
            (string) $validated['primary_color'],
            $request->file('colla_logo'),
            (bool) ($validated['remove_logo'] ?? false),
        );

        return response()->json([
            'message' => __('admin.branding_updated'),
            'data' => $branding,
        ]);
    }
}
