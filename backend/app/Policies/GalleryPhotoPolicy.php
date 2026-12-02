<?php

namespace App\Policies;

use App\Models\GalleryPhoto;
use App\Models\User;

class GalleryPhotoPolicy {
    /**
     * Determine whether the user can delete the gallery photo.
     */
    public function delete(User $actor, GalleryPhoto $photo): bool {
        return $actor->isAdmin() || $photo->user_id === $actor->id;
    }
}
