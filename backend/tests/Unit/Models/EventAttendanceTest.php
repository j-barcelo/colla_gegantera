<?php

namespace Tests\Unit\Models;

use App\Enums\AttendanceStatus;
use App\Models\Event;
use App\Models\EventAttendance;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventAttendanceTest extends TestCase {
    use RefreshDatabase;

    public function test_attendance_casts_status_companions_count_and_lunch_attending(): void {
        $attendance = EventAttendance::factory()
            ->confirmed()
            ->create([
                'companions_count' => 2,
                'lunch_attending' => true,
            ]);

        $fresh = $attendance->fresh();

        $this->assertSame(AttendanceStatus::Confirmed, $fresh->status);
        $this->assertSame(2, $fresh->companions_count);
        $this->assertTrue($fresh->lunch_attending);
    }

    public function test_enforces_unique_attendance_per_user_and_event(): void {
        $user = User::factory()->create();
        $event = Event::factory()->create();

        EventAttendance::factory()->for($event)->for($user)->create();

        $this->expectException(QueryException::class);

        EventAttendance::factory()->for($event)->for($user)->create();
    }

    public function test_confirmed_scope_filters_only_confirmed_attendances(): void {
        $event = Event::factory()->create();
        $confirmed = EventAttendance::factory()->for($event)->confirmed()->create();
        EventAttendance::factory()->for($event)->create();
        EventAttendance::factory()->for($event)->declined()->create();

        $results = EventAttendance::confirmed()->get();

        $this->assertCount(1, $results);
        $this->assertTrue($results->first()->is($confirmed));
    }

    public function test_deleting_event_cascades_to_attendances(): void {
        $event = Event::factory()->create();
        $attendance = EventAttendance::factory()->for($event)->confirmed()->create();

        $event->delete();

        $this->assertDatabaseMissing('event_attendances', ['id' => $attendance->id]);
    }
}
