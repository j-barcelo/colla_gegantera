<?php

namespace App\Services;

use App\Models\User;
use App\Support\PublicStorage;
use Illuminate\Http\UploadedFile;

class AvatarService {
    /**
     * Replace the given user's avatar file on the public disk and update the model.
     */
    public function replaceAvatar(User $user, UploadedFile $file): User {
        PublicStorage::delete($user->avatar);

        $user->update(['avatar' => PublicStorage::store($file, 'avatars')]);
        $user->refresh();

        return $user;
    }
}
