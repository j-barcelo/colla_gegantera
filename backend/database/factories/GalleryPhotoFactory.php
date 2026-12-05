<?php

namespace Database\Factories;

use App\Models\GalleryPhoto;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<GalleryPhoto>
 */
class GalleryPhotoFactory extends Factory {
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array {
        return [
            'user_id' => User::factory(),
            'image_path' => '/storage/gallery/' . Str::random(16) . '.webp',
            'taken_at' => now(),
        ];
    }
}
