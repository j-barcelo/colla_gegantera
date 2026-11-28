<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AvatarService {
    /**
     * Replace the given user's avatar file on the public disk and update the model.
     */
    public function replaceAvatar(User $user, UploadedFile $file): User {
        if ($user->avatar && str_starts_with($user->avatar, '/storage/avatars/')) {
            Storage::disk('public')->delete(Str::after($user->avatar, '/storage/'));
        }

        $path = $file->store('avatars', 'public');
        $user->update(['avatar' => '/storage/' . $path]);
        $user->refresh();

        return $user;
    }
}
