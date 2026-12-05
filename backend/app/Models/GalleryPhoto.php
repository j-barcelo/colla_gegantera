<?php

namespace App\Models;

use Database\Factories\GalleryPhotoFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'image_path', 'thumbnail_path', 'taken_at'])]
class GalleryPhoto extends Model {
    /** @use HasFactory<GalleryPhotoFactory> */
    use HasFactory;

    /**
     * User who uploaded the gallery photo.
     *
     * @return BelongsTo<User, $this>
     */
    public function uploader(): BelongsTo {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array {
        return [
            'taken_at' => 'datetime',
        ];
    }
}
