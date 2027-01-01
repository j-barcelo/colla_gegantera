<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\LocaleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LocaleController extends Controller {
    public function __construct(private readonly LocaleService $localeService) {}

    /**
     * Return available active locales and default locale with ETag + no-cache revalidation.
     */
    public function index(Request $request): JsonResponse {
        $payload = [
            'default_locale' => $this->localeService->getDefaultLocale(),
            'locales' => $this->localeService->getActiveLocales(),
        ];

        $etag = hash('sha256', (string) json_encode($payload));

        $response = response()->json($payload);
        $response->setEtag($etag);
        $response->headers->set('Cache-Control', 'no-cache');

        $response->isNotModified($request);

        return $response;
    }

    /**
     * Return client translation bundle (shared + app only) with ETag and immutable caching when ?v= matches.
     */
    public function show(Request $request, string $locale): JsonResponse {
        $bundle = $this->localeService->getClientBundle($locale);
        if ($bundle === null) abort(404);

        $etag = hash('sha256', $bundle['code'] . ':' . $bundle['version']);
        $requestedVersion = $request->query('v');
        $isVersionMatch = is_string($requestedVersion) && $requestedVersion === $bundle['version'];

        $response = response()->json($bundle);
        $response->setEtag($etag);
        $response->headers->set(
            'Cache-Control',
            $isVersionMatch ? 'public, max-age=31536000, immutable' : 'public, no-cache',
        );

        $response->isNotModified($request);

        return $response;
    }
}
