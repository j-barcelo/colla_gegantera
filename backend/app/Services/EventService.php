<?php

namespace App\Services;

use App\Enums\AttendanceStatus;
use App\Enums\EventType;
use App\Models\Event;
use App\Models\EventAttendance;
use App\Models\Role;
use App\Models\User;
use App\Support\PublicStorage;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

class EventService {
    /**
     * List events for an authenticated member with attendance aggregates.
     *
     * @param  array<string, mixed>  $filters
     * @return Collection<int, Event>
     */
    public function listForUser(User $user, array $filters = []): Collection {
        $filter = (string) ($filters['filter'] ?? 'all');
        $includePast = filter_var($filters['include_past'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $hasRange = !empty($filters['from']) || !empty($filters['to']);

        $query = Event::query()->with($this->userRelations($user))
            ->withCount($this->attendanceCountConstraints())
            ->withSum($this->confirmedCompanionsSumConstraint(), 'companions_count');

        if ($hasRange) {
            if (!empty($filters['from'])) {
                $query->where('start_date', '>=', Carbon::parse((string) $filters['from'])->startOfDay());
            }
            if (!empty($filters['to'])) {
                $query->where('start_date', '<=', Carbon::parse((string) $filters['to'])->endOfDay());
            }
            $query->orderBy('start_date');
        } elseif (!$includePast) {
            $query->upcoming();
        } else {
            $query->orderBy('start_date');
        }

        if (!empty($filters['type'])) {
            $query->where('type', $filters['type']);
        }

        if ($filter === 'confirmed') {
            $query->whereHas('attendances', function (Builder $attendanceQuery) use ($user) {
                $attendanceQuery->where('user_id', $user->id)->where('status', AttendanceStatus::Confirmed);
            });
        } elseif ($filter === 'pending') {
            $query->whereDoesntHave('attendances', function (Builder $attendanceQuery) use ($user) {
                $attendanceQuery->where('user_id', $user->id)->whereIn('status', [AttendanceStatus::Confirmed, AttendanceStatus::Declined]);
            });
        }

        return $query->get();
    }

    /**
     * Load a single event with the authenticated user's attendance and aggregates.
     */
    public function loadEventForUser(Event $event, User $user): Event {
        return $event->load([...$this->userRelations($user),  'confirmedAttendances.user:id,name,surname,avatar'])
            ->loadCount($this->attendanceCountConstraints())
            ->loadSum($this->confirmedCompanionsSumConstraint(), 'companions_count');
    }

    /**
     * Create a new event and optionally store its poster image on the public disk.
     *
     * @param  array<string, mixed>  $data
     */
    public function createEvent(User $creator, array $data, ?UploadedFile $image = null): Event {
        $imagePath = $image ? PublicStorage::store($image, 'events') : null;

        $event = Event::create(['user_id' => $creator->id,  ...$this->buildEventAttributes($data, $imagePath)]);

        return $this->loadEventForUser($event, $creator);
    }

    /**
     * Update an existing event and manage poster image replacement or removal.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateEvent(Event $event, User $actor, array $data, ?UploadedFile $image = null): Event {
        $typeValue = $data['type'] ?? $event->type?->value ?? EventType::Trobada->value;
        $isTrobada = $typeValue === EventType::Trobada->value;
        $imagePath = $event->image;

        if ($image) {
            PublicStorage::delete($event->image);
            $imagePath = PublicStorage::store($image, 'events');
        } elseif (!$isTrobada || !empty($data['remove_image'])) {
            PublicStorage::delete($event->image);
            $imagePath = null;
        }

        $event->update($this->buildEventAttributes([...$data, 'type' => $typeValue], $imagePath));

        return $this->loadEventForUser($event->fresh() ?? $event, $actor);
    }

    /**
     * Delete an event and clean up any locally stored poster image.
     */
    public function deleteEvent(Event $event): void {
        PublicStorage::delete($event->image);
        $event->delete();
    }

    /**
     * Build normalized attribute payload shared by event creation and update.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function buildEventAttributes(array $data, ?string $imagePath): array {
        $isTrobada = ($data['type'] ?? null) === EventType::Trobada->value;

        return [
            'type' => $data['type'],
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'image' => $isTrobada ? $imagePath : null,
            'itinerary' => $isTrobada ? ($data['itinerary'] ?? []) : [],
            'start_date' => $data['start_date'],
            'end_date' => $isTrobada ? ($data['end_date'] ?? null) : null,
            'attendance_deadline' => $isTrobada ? ($data['attendance_deadline'] ?? null) : null,
            'location' => $data['location'],
            'address' => $data['address'] ?? null,
            'map_url' => $isTrobada ? ($data['map_url'] ?? null) : null,
            'is_public' => $isTrobada,
        ];
    }

    /**
     * Create or update the authenticated user's attendance for an event.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException
     */
    public function updateAttendance(Event $event, User $user, array $data): Event {
        $referenceDate = $event->end_date ?? $event->start_date;
        if ($referenceDate && now()->isAfter($referenceDate)) {
            throw ValidationException::withMessages(['status' => [__('events.event_already_passed')]]);
        }

        if ($event->attendance_deadline && now()->isAfter($event->attendance_deadline)) {
            throw ValidationException::withMessages(['status' => [__('events.attendance_deadline_passed')]]);
        }

        $existing = EventAttendance::query()->where('event_id', $event->id)->where('user_id', $user->id)->first();

        $defaultRole = $user->hasRole([Role::MUSICIAN_ROLE]) && !$user->hasRole([Role::DEFAULT_MEMBER_ROLE])
            ? Role::MUSICIAN_ROLE
            : Role::DEFAULT_MEMBER_ROLE;

        EventAttendance::updateOrCreate(
            [
                'event_id' => $event->id,
                'user_id' => $user->id,
            ],
            [
                'status' => $data['status'],
                'companions_count' => $data['companions_count'] ?? $existing?->companions_count ?? 0,
                'performance_role' => $data['performance_role'] ?? $existing?->performance_role ?? $defaultRole,
                'lunch_attending' => $data['lunch_attending'] ?? $existing?->lunch_attending ?? false,
                'notes' => array_key_exists('notes', $data) ? $data['notes'] : $existing?->notes,
            ],
        );

        return $this->loadEventForUser($event, $user);
    }

    /**
     * Eager-load constraints scoped to the authenticated user.
     *
     * @return array<int|string, mixed>
     */
    private function userRelations(User $user): array {
        return [
            'attendances' => fn ($query) => $query->where('user_id', $user->id),
            'trustedColla:id,name,api_url,logo_url',
            'sharedCollas:id,name',
        ];
    }

    /**
     * Aggregate counts for confirmed attendees and roles.
     *
     * @return array<string, callable>
     */
    private function attendanceCountConstraints(): array {
        return [
            'attendances as confirmed_attendances_count' => fn (Builder $query) => $query->where('status', AttendanceStatus::Confirmed),
            'attendances as carriers_count' => fn (Builder $query) => $query->where('status', AttendanceStatus::Confirmed)->where('performance_role', Role::DEFAULT_MEMBER_ROLE),
            'attendances as musicians_count' => fn (Builder $query) => $query->where('status', AttendanceStatus::Confirmed)->where('performance_role', Role::MUSICIAN_ROLE),
        ];
    }

    /**
     * Aggregate sum constraint for confirmed companions.
     *
     * @return array<string, callable>
     */
    private function confirmedCompanionsSumConstraint(): array {
        return ['attendances as confirmed_companions_sum' => fn (Builder $query) => $query->where('status', AttendanceStatus::Confirmed)];
    }
}
