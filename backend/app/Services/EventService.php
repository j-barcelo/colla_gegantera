<?php

namespace App\Services;

use App\Enums\AttendanceStatus;
use App\Models\Event;
use App\Models\EventAttendance;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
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

        $query = Event::query()->with($this->userRelations($user))
            ->withCount($this->attendanceCountConstraints())
            ->withSum($this->confirmedCompanionsSumConstraint(), 'companions_count');

        if (!$includePast) {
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
     * Create or update the authenticated user's attendance for an event.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException
     */
    public function updateAttendance(Event $event, User $user, array $data): Event {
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
        return ['attendances' => fn ($query) => $query->where('user_id', $user->id)];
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
