<?php

namespace App\Http\Resources;

use App\Models\GalleryPhoto;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin GalleryPhoto
 */
class GalleryPhotoResource extends JsonResource {
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array {
        $takenAt = $this->taken_at ?? $this->created_at;

        return [
            'id' => $this->id,
            'image' => $this->image_path,
            'thumbnail' => $this->thumbnail_path ?? $this->image_path,
            'taken_at' => $takenAt?->toIso8601String(),
            'year' => $takenAt ? (int) $takenAt->year : null,
            'uploader' => $this->whenLoaded('uploader', fn () => [
                'id' => $this->uploader->id,
                'name' => $this->uploader->name,
                'surname' => $this->uploader->surname,
            ]),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
