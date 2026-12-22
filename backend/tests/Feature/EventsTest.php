<?php

namespace Tests\Feature;

use App\Enums\AttendanceStatus;
use App\Enums\EventType;
use App\Models\Event;
use App\Models\EventAttendance;
use App\Models\Role;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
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

    public function test_returns_latest_confirmed_attendees_first_with_newly_confirmed_user_at_top(): void {
        $earlierMember = User::factory()->create(['name' => 'Maria']);
        $latestMember = User::factory()->create(['name' => 'Miquel']);
        $event = Event::factory()->create(['attendance_deadline' => now()->addDays(2)]);

        EventAttendance::factory()->for($event)->for($earlierMember)->confirmed()->create([
            'updated_at' => now()->subHour(),
        ]);

        Sanctum::actingAs($latestMember);

        $this->putJson($this->attendanceUrl($event), [
            'status' => AttendanceStatus::Confirmed->value,
            'companions_count' => 1,
        ])
            ->assertOk()
            ->assertJsonCount(2, 'data.attendees')
            ->assertJsonPath('data.attendees.0.id', $latestMember->id)
            ->assertJsonPath('data.attendees.1.id', $earlierMember->id);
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

    public function test_attendance_update_rejects_past_events_even_without_deadline(): void {
        $member = User::factory()->create();
        $pastEvent = Event::factory()->past()->create([
            'end_date' => null,
            'attendance_deadline' => null,
        ]);

        Sanctum::actingAs($member);

        $this->putJson($this->attendanceUrl($pastEvent), [
            'status' => AttendanceStatus::Confirmed->value,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status'])
            ->assertJsonPath('errors.status.0', __('events.event_already_passed'));
    }

    public function test_lists_past_events_when_include_past_is_enabled(): void {
        $member = User::factory()->create();
        $pastEvent = Event::factory()->past()->create(['title' => 'Past Event']);
        $upcomingEvent = Event::factory()->create([
            'title' => 'Upcoming Event',
            'start_date' => now()->addDays(5),
        ]);

        Sanctum::actingAs($member);

        $this->getJson(self::EVENTS_URL . '?include_past=1')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $pastEvent->id)
            ->assertJsonPath('data.1.id', $upcomingEvent->id);
    }

    public function test_filters_events_by_from_and_to_date_range(): void {
        $member = User::factory()->create();
        Event::factory()->create(['title' => 'Before Range', 'start_date' => '2024-09-15 10:00:00']);
        $inRangeFirst = Event::factory()->create(['title' => 'In Range 1', 'start_date' => '2024-10-01 09:00:00']);
        $inRangeSecond = Event::factory()->create(['title' => 'In Range 2', 'start_date' => '2024-11-30 22:00:00']);
        Event::factory()->create(['title' => 'After Range', 'start_date' => '2024-12-05 10:00:00']);

        Sanctum::actingAs($member);

        $this->getJson(self::EVENTS_URL . '?from=2024-10-01&to=2024-11-30')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $inRangeFirst->id)
            ->assertJsonPath('data.1.id', $inRangeSecond->id);

        $this->getJson(self::EVENTS_URL . '?from=2024-11-30&to=2024-10-01')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['to']);
    }

    public function test_admin_can_create_trobada_with_itinerary_and_poster_image(): void {
        Storage::fake('public');

        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $itinerary = [
            ['time' => '09:30h', 'title' => 'Plantada', 'location' => 'Plaça Major'],
            ['time' => '11:00h', 'title' => 'Cercavila', 'location' => null],
        ];

        $response = $this->postJson('/api/admin/events', [
            'type' => EventType::Trobada->value,
            'title' => '24ª Trobada de Gegants',
            'start_date' => now()->addWeeks(2)->toIso8601String(),
            'attendance_deadline' => now()->addWeek()->toIso8601String(),
            'location' => 'Inca',
            'address' => 'Plaça de Santa Maria la Major',
            'description' => 'Trobada anual.',
            'itinerary' => $itinerary,
            'image' => UploadedFile::fake()->image('cartell.webp', 800, 1000),
        ]);

        $response->assertCreated()
            ->assertJsonPath('message', __('events.event_created'))
            ->assertJsonPath('data.type', EventType::Trobada->value)
            ->assertJsonPath('data.title', '24ª Trobada de Gegants')
            ->assertJsonPath('data.is_public', true)
            ->assertJsonCount(2, 'data.itinerary');

        $imageUrl = $response->json('data.image');
        $this->assertNotNull($imageUrl);
        $this->assertStringStartsWith('/storage/events/', $imageUrl);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        $disk->assertExists(Str::after($imageUrl, '/storage/'));
    }

    public function test_admin_can_create_assaig_and_non_admin_is_forbidden(): void {
        $admin = User::factory()->admin()->create();
        $member = User::factory()->create();

        Sanctum::actingAs($member);
        $this->postJson('/api/admin/events', [
            'type' => EventType::Assaig->value,
            'title' => 'Assaig divendres',
            'start_date' => now()->addDays(4)->toIso8601String(),
            'location' => 'Inca',
        ])->assertForbidden();

        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/events', [
            'type' => EventType::Assaig->value,
            'title' => 'Assaig divendres',
            'start_date' => now()->addDays(4)->toIso8601String(),
            'location' => 'Inca',
            'address' => 'Local social',
        ])
            ->assertCreated()
            ->assertJsonPath('data.type', EventType::Assaig->value)
            ->assertJsonPath('data.is_public', false)
            ->assertJsonCount(0, 'data.itinerary');
    }

    public function test_admin_event_creation_validates_required_fields(): void {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->postJson('/api/admin/events', ['type' => 'invalid'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['type', 'title', 'start_date', 'location']);
    }

    public function test_admin_can_update_event_and_replace_or_remove_poster_image(): void {
        Storage::fake('public');

        $admin = User::factory()->admin()->create();
        $member = User::factory()->create();

        $oldPath = UploadedFile::fake()->image('old.webp', 600, 800)->store('events', 'public');
        $event = Event::factory()->create([
            'type' => EventType::Trobada,
            'title' => 'Trobada antiga',
            'image' => '/storage/' . $oldPath,
        ]);

        Sanctum::actingAs($member);
        $this->putJson("/api/admin/events/{$event->id}", [
            'title' => 'Intento sense permís',
            'start_date' => now()->addWeeks(2)->toIso8601String(),
            'location' => 'Inca',
        ])->assertForbidden();

        Sanctum::actingAs($admin);
        $response = $this->post("/api/admin/events/{$event->id}", [
            '_method' => 'PUT',
            'type' => EventType::Trobada->value,
            'title' => 'Trobada actualitzada',
            'start_date' => now()->addWeeks(3)->toIso8601String(),
            'location' => 'Manacor',
            'address' => 'Plaça de sa Bassa',
            'description' => 'Descripció nova',
            'itinerary' => json_encode([['time' => '10:00h', 'title' => 'Plantada', 'location' => 'Centre']]),
            'image' => UploadedFile::fake()->image('new.webp', 800, 1000),
        ]);

        $response->assertOk()
            ->assertJsonPath('message', __('events.event_updated'))
            ->assertJsonPath('data.title', 'Trobada actualitzada')
            ->assertJsonPath('data.location', 'Manacor')
            ->assertJsonCount(1, 'data.itinerary');

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        $disk->assertMissing($oldPath);
        $newImageUrl = $response->json('data.image');
        $this->assertNotNull($newImageUrl);
        $disk->assertExists(Str::after($newImageUrl, '/storage/'));

        $this->putJson("/api/admin/events/{$event->id}", [
            'type' => EventType::Trobada->value,
            'title' => 'Sense cartell',
            'start_date' => now()->addWeeks(3)->toIso8601String(),
            'location' => 'Manacor',
            'remove_image' => true,
        ])
            ->assertOk()
            ->assertJsonPath('data.image', null);

        $disk->assertMissing(Str::after($newImageUrl, '/storage/'));
    }

    public function test_admin_can_delete_event_and_non_admin_is_forbidden(): void {
        Storage::fake('public');

        $admin = User::factory()->admin()->create();
        $member = User::factory()->create();

        $storedPath = UploadedFile::fake()->image('poster.webp', 600, 800)->store('events', 'public');
        $event = Event::factory()->create(['image' => '/storage/' . $storedPath]);

        Sanctum::actingAs($member);
        $this->deleteJson("/api/admin/events/{$event->id}")->assertForbidden();
        $this->assertDatabaseHas('events', ['id' => $event->id]);

        Sanctum::actingAs($admin);
        $this->deleteJson("/api/admin/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('message', __('events.event_deleted'));

        $this->assertDatabaseMissing('events', ['id' => $event->id]);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        $disk->assertMissing($storedPath);
    }

    public function test_admin_event_rejects_attendance_deadline_after_start_date(): void {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $startDate = now()->addWeeks(2);

        $this->postJson('/api/admin/events', [
            'type' => EventType::Trobada->value,
            'title' => 'Trobada amb termini invàlid',
            'start_date' => $startDate->toIso8601String(),
            'attendance_deadline' => $startDate->copy()->addDay()->toIso8601String(),
            'location' => 'Inca',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['attendance_deadline']);
    }
}
