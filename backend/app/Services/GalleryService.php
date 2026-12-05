<?php

namespace App\Services;

use App\Models\GalleryPhoto;
use App\Models\User;
use App\Support\PublicStorage;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;

class GalleryService {
    /**
     * List gallery photos optionally filtered by year along with available years.
     *
     * @return array{photos: Collection<int, GalleryPhoto>, available_years: array<int, int>}
     */
    public function listPhotos(?int $year = null): array {
        $query = GalleryPhoto::query()
            ->with('uploader:id,name,surname')
            ->orderByDesc('taken_at')
            ->orderByDesc('id');

        if ($year !== null) {
            $startOfYear = Carbon::create($year, 1, 1)->startOfDay();
            $endOfYear = Carbon::create($year, 12, 31)->endOfDay();
            $query->whereBetween('taken_at', [$startOfYear, $endOfYear]);
        }

        $availableYears = GalleryPhoto::query()
            ->orderByDesc('taken_at')
            ->pluck('taken_at')
            ->filter()
            ->map(fn (CarbonInterface $date): int => (int) $date->year)
            ->unique()
            ->values()
            ->all();

        return [
            'photos' => $query->get(),
            'available_years' => $availableYears,
        ];
    }

    /**
     * Store a new gallery photo (and optional thumbnail) on the public disk and persist its database record.
     */
    public function storePhoto(User $uploader, UploadedFile $file, ?UploadedFile $thumbnail = null): GalleryPhoto {
        $thumbnailPath = $thumbnail ? PublicStorage::store($thumbnail, 'gallery/thumbnails') : null;

        $photo = GalleryPhoto::create([
            'user_id' => $uploader->id,
            'image_path' => PublicStorage::store($file, 'gallery'),
            'thumbnail_path' => $thumbnailPath,
            'taken_at' => now(),
        ]);

        return $photo->load('uploader:id,name,surname');
    }

    /**
     * Delete a gallery photo and remove its locally stored files from the public disk.
     */
    public function deletePhoto(GalleryPhoto $photo): void {
        PublicStorage::delete($photo->image_path);
        PublicStorage::delete($photo->thumbnail_path);

        $photo->delete();
    }
}
