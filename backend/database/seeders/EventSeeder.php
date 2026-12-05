<?php

namespace Database\Seeders;

use App\Enums\AttendanceStatus;
use App\Enums\UserStatus;
use App\Models\Event;
use App\Models\EventAttendance;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class EventSeeder extends Seeder {
    /**
     * Seed events and random member attendances via factories.
     */
    public function run(): void {
        $activeUsers = User::with('roles')->where('status', UserStatus::Active)->get();

        if ($activeUsers->isEmpty()) {
            $activeUsers = User::factory()->admin()->count(1)->create()->load('roles');
        }

        $events = Event::factory()->count(8)
            ->state(fn () => ['user_id' => $activeUsers->random()->id])
            ->create();

        $events->each(function (Event $event) use ($activeUsers) {
            $participantsCount = random_int(1, $activeUsers->count());
            $participants = $activeUsers->random($participantsCount);

            $participants->each(function (User $member) use ($event) {
                $status = fake()->randomElement(AttendanceStatus::cases());
                $performanceRole = $member->hasRole([Role::MUSICIAN_ROLE]) ? Role::MUSICIAN_ROLE : Role::DEFAULT_MEMBER_ROLE;

                EventAttendance::factory()
                    ->for($event)
                    ->for($member)
                    ->create([
                        'status' => $status,
                        'performance_role' => $performanceRole,
                        'companions_count' => $status === AttendanceStatus::Confirmed ? random_int(0, 2) : 0,
                        'lunch_attending' => $status === AttendanceStatus::Confirmed ? fake()->boolean(70) : false,
                    ]);
            });
        });
    }
}
