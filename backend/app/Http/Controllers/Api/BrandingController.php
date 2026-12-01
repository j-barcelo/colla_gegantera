<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\BrandingService;
use Illuminate\Http\JsonResponse;

class BrandingController extends Controller {
    /**
     * Return public colla branding configuration.
     */
    public function __invoke(BrandingService $brandingService): JsonResponse {
        return response()->json([
            'data' => $brandingService->getBranding(),
        ]);
    }
}
