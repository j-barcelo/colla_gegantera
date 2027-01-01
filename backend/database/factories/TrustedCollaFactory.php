<?php

namespace Database\Factories;

use App\Models\TrustedColla;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TrustedColla>
 */
class TrustedCollaFactory extends Factory {
    protected $model = TrustedColla::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array {
        $slug = fake()->unique()->slug(2);

        return [
            'name' => 'Colla Gegantera ' . fake()->city(),
            'api_url' => "https://{$slug}.example.cat",
            'logo_url' => null,
            'shared_secret' => bin2hex(random_bytes(32)),
            'can_send' => true,
            'can_receive' => true,
            'last_synced_at' => null,
        ];
    }
}
