<?php

namespace Tests\Feature;

use App\Enums\AttendanceStatus;
use App\Enums\EventType;
use App\Models\Event;
use App\Models\EventAttendance;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EventsTest extends TestCase {
    use RefreshDatabase;

    private const string EVENTS_URL = '/api/events';
    private const string ATTENDANCE_SUFFIX = '/attendance';

    protected function setUp(): void {
        parent::setUp();
        User::factory()->admin()->create();
    }

    private function attendanceUrl(Event $event): string {
        return self::EVENTS_URL . '/' . $event->id . self::ATTENDANCE_SUFFIX;
    }

    public function test_unauthenticated_user_cannot_access_events_endpoints(): void {
        $event = Event::factory()->create();

        $this->getJson(self::EVENTS_URL)->assertUnauthorized();
        $this->get(self::EVENTS_URL, ['Accept' => 'text/html'])->assertUnauthorized();
        $this->getJson(self::EVENTS_URL . '/' . $event->id)->assertUnauthorized();
        $this->putJson($this->attendanceUrl($event), [
            'status' => AttendanceStatus::Confirmed->value,
        ])->assertUnauthorized();
    }

    public function test_lists_upcoming_events_chronologically_with_attendance_aggregates(): void {
        $member = User::factory()->create();
        $carrier = User::factory()->create();
        $musician = User::factory()->create();

        Event::factory()->past()->create(['title' => 'Past Event']);

        $laterEvent = Event::factory()->create([
            'title' => 'Later Event',
            'start_date' => now()->addDays(14),
        ]);

        $soonerEvent = Event::factory()->create([
            'title' => 'Sooner Event',
            'start_date' => now()->addDays(5),
        ]);

        EventAttendance::factory()->for($soonerEvent)->for($member)->confirmed()->create([
            'companions_count' => 2,
            'performance_role' => Role::DEFAULT_MEMBER_ROLE,
        ]);
        EventAttendance::factory()->for($soonerEvent)->for($carrier)->confirmed()->create([
            'companions_count' => 0,
            'performance_role' => Role::DEFAULT_MEMBER_ROLE,
        ]);
        EventAttendance::factory()->for($soonerEvent)->for($musician)->confirmed()->create([
            'companions_count' => 1,
            'performance_role' => Role::MUSICIAN_ROLE,
        ]);
        EventAttendance::factory()->for($soonerEvent)->declined()->create([
            'companions_count' => 3,
            'performance_role' => Role::MUSICIAN_ROLE,
        ]);

        Sanctum::actingAs($member);

        $response = $this->getJson(self::EVENTS_URL);

        $response->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $soonerEvent->id)
            ->assertJsonPath('data.0.confirmed', true)
            ->assertJsonPath('data.0.user_attendance_status', AttendanceStatus::Confirmed->value)
            ->assertJsonPath('data.0.attendees_count', 6)
            ->assertJsonPath('data.0.carriers_count', 2)
            ->assertJsonPath('data.0.musicians_count', 1)
            ->assertJsonPath('data.1.id', $laterEvent->id)
            ->assertJsonPath('data.1.confirmed', false)
            ->assertJsonPath('data.1.user_attendance_status', AttendanceStatus::Pending->value)
            ->assertJsonPath('data.1.attendees_count', 0);
    }

    public function test_filters_events_by_user_attendance_status_and_type(): void {
        $member = User::factory()->create();

        $confirmedTrobada = Event::factory()->create([
            'type' => EventType::Trobada,
            'start_date' => now()->addDays(3),
        ]);
        $pendingAssaig = Event::factory()->create([
            'type' => EventType::Assaig,
            'start_date' => now()->addDays(4),
        ]);
        $explicitPending = Event::factory()->create([
            'type' => EventType::Reunio,
            'start_date' => now()->addDays(5),
        ]);
        $declinedEvent = Event::factory()->create([
            'type' => EventType::Trobada,
            'start_date' => now()->addDays(6),
        ]);

        EventAttendance::factory()->for($confirmedTrobada)->for($member)->confirmed()->create();
        EventAttendance::factory()->for($explicitPending)->for($member)->create(['status' => AttendanceStatus::Pending]);
        EventAttendance::factory()->for($declinedEvent)->for($member)->declined()->create();

        Sanctum::actingAs($member);

        $this->getJson(self::EVENTS_URL . '?filter=confirmed')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $confirmedTrobada->id);

        $this->getJson(self::EVENTS_URL . '?filter=pending')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $pendingAssaig->id)
            ->assertJsonPath('data.1.id', $explicitPending->id);

        $this->getJson(self::EVENTS_URL . '?type=' . EventType::Assaig->value)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $pendingAssaig->id);
    }

    public function test_rejects_invalid_filter_with_422(): void {
        $member = User::factory()->create();
        Sanctum::actingAs($member);

        $this->getJson(self::EVENTS_URL . '?filter=invalid')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['filter']);
    }

    public function test_shows_single_event_and_returns_404_for_missing_event(): void {
        $member = User::factory()->create(['name' => 'Miquel', 'surname' => 'Pons Gomila']);
        $otherConfirmed = User::factory()->create(['name' => 'Maria', 'surname' => 'Genovard']);
        $itinerary = [['time' => '09:30h', 'title' => 'Plantada de gegants', 'location' => 'Plaça Major']];

        $event = Event::factory()->create([
            'image' => '/storage/events/inca-23.webp',
            'itinerary' => $itinerary,
            'location' => 'Inca',
            'address' => 'Plaça de Santa Maria la Major',
            'map_url' => 'https://maps.google.com/?q=Inca',
        ]);

        EventAttendance::factory()->for($event)->for($member)->confirmed()->create([
            'companions_count' => 1,
            'performance_role' => Role::DEFAULT_MEMBER_ROLE,
        ]);
        EventAttendance::factory()->for($event)->for($otherConfirmed)->confirmed()->create([
            'companions_count' => 0,
            'performance_role' => Role::MUSICIAN_ROLE,
        ]);
        EventAttendance::factory()->for($event)->declined()->create();

        Sanctum::actingAs($member);

        $this->getJson(self::EVENTS_URL . '/' . $event->id)
            ->assertOk()
            ->assertJsonPath('data.id', $event->id)
            ->assertJsonPath('data.title', $event->title)
            ->assertJsonPath('data.image', '/storage/events/inca-23.webp')
            ->assertJsonPath('data.location', 'Inca')
            ->assertJsonPath('data.address', 'Plaça de Santa Maria la Major')
            ->assertJsonPath('data.map_url', 'https://maps.google.com/?q=Inca')
            ->assertJsonPath('data.itinerary', $itinerary)
            ->assertJsonCount(2, 'data.attendees')
            ->assertJsonPath('data.attendees.0.name', 'Miquel')
            ->assertJsonPath('data.attendees.0.companions_count', 1);

        $this->getJson(self::EVENTS_URL . '/999999')->assertNotFound();
    }

    public function test_authenticated_user_can_create_and_update_attendance(): void {
        $musician = User::factory()->withRole(Role::MUSICIAN_ROLE)->create();
        $event = Event::factory()->create(['attendance_deadline' => now()->addDays(2)]);

        Sanctum::actingAs($musician);

        $createResponse = $this->putJson($this->attendanceUrl($event), [
            'status' => AttendanceStatus::Confirmed->value,
            'companions_count' => 1,
            'lunch_attending' => true,
            'notes' => 'Porto la gralla',
        ]);

        $createResponse->assertOk()
            ->assertJsonPath('message', __('events.attendance_updated'))
            ->assertJsonPath('data.confirmed', true)
            ->assertJsonPath('data.attendees_count', 2)
            ->assertJsonPath('data.musicians_count', 1)
            ->assertJsonPath('data.user_attendance.performance_role', Role::MUSICIAN_ROLE)
            ->assertJsonPath('data.user_attendance.lunch_attending', true);

        $this->assertDatabaseHas('event_attendances', [
            'event_id' => $event->id,
            'user_id' => $musician->id,
            'status' => AttendanceStatus::Confirmed->value,
            'companions_count' => 1,
            'performance_role' => Role::MUSICIAN_ROLE,
            'lunch_attending' => 1,
        ]);

        $updateResponse = $this->putJson($this->attendanceUrl($event), [
            'status' => AttendanceStatus::Declined->value,
        ]);

        $updateResponse->assertOk()
            ->assertJsonPath('data.confirmed', false)
            ->assertJsonPath('data.user_attendance_status', AttendanceStatus::Declined->value)
            ->assertJsonPath('data.attendees_count', 0)
            ->assertJsonPath('data.musicians_count', 0);
    }

    public function test_attendance_update_rejects_expired_deadline_and_invalid_status_with_422(): void {
        $member = User::factory()->create();
        $expiredEvent = Event::factory()->create(['attendance_deadline' => now()->subHour()]);

        Sanctum::actingAs($member);

        $this->putJson($this->attendanceUrl($expiredEvent), [
            'status' => AttendanceStatus::Confirmed->value,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status'])
            ->assertJsonPath('errors.status.0', __('events.attendance_deadline_passed'));

        $openEvent = Event::factory()->create(['attendance_deadline' => now()->addDay()]);

        $this->putJson($this->attendanceUrl($openEvent), ['status' => 'maybe'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);
    }
}
