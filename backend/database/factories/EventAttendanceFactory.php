<?php

namespace Database\Factories;

use App\Enums\AttendanceStatus;
use App\Models\Event;
use App\Models\EventAttendance;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EventAttendance>
 */
class EventAttendanceFactory extends Factory {
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array {
        return [
            'event_id' => Event::factory(),
            'user_id' => User::factory(),
            'status' => AttendanceStatus::Pending,
            'companions_count' => 0,
            'performance_role' => Role::DEFAULT_MEMBER_ROLE,
            'lunch_attending' => false,
            'notes' => null,
        ];
    }

    /**
     * Indicate that the member confirmed attendance.
     */
    public function confirmed(): static {
        return $this->state(fn () => ['status' => AttendanceStatus::Confirmed]);
    }

    /**
     * Indicate that the member declined attendance.
     */
    public function declined(): static {
        return $this->state(fn () => ['status' => AttendanceStatus::Declined]);
    }

    /**
     * Set the performance role for this attendance.
     */
    public function withPerformanceRole(string $role): static {
        return $this->state(fn () => ['performance_role' => $role]);
    }
}
