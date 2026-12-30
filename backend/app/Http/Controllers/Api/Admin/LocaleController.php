<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Admin\UpdateLocaleRequest;
use App\Services\LocaleService;
use Illuminate\Http\JsonResponse;

class LocaleController extends Controller {
    public function __construct(private readonly LocaleService $localeService) {}

    /**
     * Update the colla default locale after validating against active locales.
     */
    public function update(UpdateLocaleRequest $request): JsonResponse {
        $locale = $this->localeService->setDefaultLocale($request->validated('locale'));

        return response()->json([
            'message' => __('admin.locale_updated'),
            'data' => ['default_locale' => $locale],
        ]);
    }
}
