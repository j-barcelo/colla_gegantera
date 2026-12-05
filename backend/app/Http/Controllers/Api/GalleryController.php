<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreGalleryPhotoRequest;
use App\Http\Resources\GalleryPhotoResource;
use App\Models\GalleryPhoto;
use App\Services\GalleryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class GalleryController extends Controller {
    public function __construct(private readonly GalleryService $galleryService) {}

    /**
     * List gallery photos optionally filtered by year.
     */
    public function index(Request $request): JsonResponse {
        $validated = $request->validate([
            'year' => ['nullable', 'integer', 'min:1900', 'max:2100'],
        ]);

        $year = isset($validated['year']) ? (int) $validated['year'] : null;
        $result = $this->galleryService->listPhotos($year);

        return response()->json([
            'data' => GalleryPhotoResource::collection($result['photos'])->resolve(),
            'available_years' => $result['available_years'],
        ]);
    }

    /**
     * Upload a new image to the internal gallery.
     */
    public function store(StoreGalleryPhotoRequest $request): JsonResponse {
        $photo = $this->galleryService->storePhoto(
            $request->user(),
            $request->file('image'),
            $request->file('thumbnail'),
        );

        return response()->json([
            'message' => __('gallery.photo_uploaded'),
            'data' => (new GalleryPhotoResource($photo))->resolve(),
        ], 201);
    }

    /**
     * Delete a gallery photo if the user is an administrator or the uploader.
     */
    public function destroy(GalleryPhoto $photo): JsonResponse {
        Gate::authorize('delete', $photo);

        $this->galleryService->deletePhoto($photo);

        return response()->json(['message' => __('gallery.photo_deleted')]);
    }
}
