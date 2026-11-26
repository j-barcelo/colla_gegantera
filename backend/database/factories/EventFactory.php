<?php

namespace Database\Factories;

use App\Enums\EventType;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory {
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array {
        $type = fake()->randomElement(EventType::cases());
        $city = fake()->city();
        $address = fake()->streetAddress();
        $edition = $type === EventType::Trobada ? fake()->numberBetween(1, 35) . 'ª' : null;
        $startHour = fake()->randomElement([9, 10, 11, 16, 17, 18, 19]);
        $startMinute = fake()->randomElement([0, 30]);
        $startDate = Carbon::instance(fake()->dateTimeBetween('+1 week', '+3 months'))->setTime($startHour, $startMinute);

        $title = match ($type) {
            EventType::Trobada => trim(($edition ? $edition . ' ' : '') . 'Trobada de Gegants de ' . $city),
            EventType::Assaig => 'Assaig general de ' . fake()->randomElement(['portadors', 'grallers i tabals', 'la colla']),
            EventType::Reunio => 'Reunió de ' . fake()->randomElement(['junta', 'preparació de sortides', 'colla']),
        };

        $description = match ($type) {
            EventType::Trobada => fake()->randomElement([
                "Plantada i cercavila pels carrers de $city amb colles convidades.",
                "Sortida de gegants a $city amb ballada final a la plaça major.",
                "Trobada gegantera a $city amb passejada pel nucli antic i dinar de germanor.",
            ]),
            EventType::Assaig => fake()->randomElement([
                "Assaig setmanal al local de $city per preparar les properes sortides.",
                "Sessió pràctica de balls, canvis de portador i coordinació musical a $city.",
                "Prova de figures i repàs del repertori tradicional a $city.",
            ]),
            EventType::Reunio => fake()->randomElement([
                "Trobada organitzativa a $city per planificar el calendari de sortides.",
                "Revisió de logística, torns de portadors i comunicació de la colla a $city.",
                "Coordinació d'activitats, vestuari i manteniment dels gegants a $city.",
            ]),
        };

        $itinerary = $type === EventType::Trobada ? [
            [
                'time' => $startDate->format('H:i') . 'h',
                'title' => 'Concentració i plantada dels gegants de les diferents colles.',
                'location' => 'Plaça Major de ' . $city,
            ],
            [
                'time' => $startDate->copy()->addMinutes(90)->format('H:i') . 'h',
                'title' => 'Cercavila.',
                'location' => 'Carrers del centre de ' . $city,
            ],
            [
                'time' => $startDate->copy()->addMinutes(150)->format('H:i') . 'h',
                'title' => 'Ballada de gegants.',
                'location' => 'Plaça de la Vila de ' . $city,
            ],
        ] : [];

        return [
            'user_id' => User::factory(),
            'edition' => $edition,
            'title' => $title,
            'description' => $description,
            'image' => null,
            'itinerary' => $itinerary,
            'type' => $type,
            'start_date' => $startDate,
            'end_date' => $startDate->copy()->addHours(fake()->numberBetween(2, 5)),
            'attendance_deadline' => $startDate->copy()->subDays(fake()->numberBetween(2, 5))->setTime(23, 59),
            'location' => $city,
            'address' => $address,
            'map_url' => 'https://www.google.com/maps/search/?api=1&query=' . urlencode("$address, $city"),
            'is_public' => $type === EventType::Trobada ? fake()->boolean(85) : false,
        ];
    }

    /**
     * Indicate that the event is public.
     */
    public function publicOnly(): static {
        return $this->state(fn () => ['is_public' => true]);
    }

    /**
     * Indicate that the event is private (internal to the colla).
     */
    public function privateOnly(): static {
        return $this->state(fn () => ['is_public' => false]);
    }

    /**
     * Indicate that the event has already occurred.
     */
    public function past(): static {
        return $this->state(function () {
            $startDate = Carbon::instance(fake()->dateTimeBetween('-3 months', '-2 days'))->setTime(10, 0);

            return [
                'start_date' => $startDate,
                'end_date' => $startDate->copy()->addHours(3),
                'attendance_deadline' => $startDate->copy()->subDays(3),
            ];
        });
    }
}
