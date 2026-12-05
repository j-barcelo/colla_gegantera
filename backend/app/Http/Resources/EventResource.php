<?php

namespace App\Http\Resources;

use App\Enums\AttendanceStatus;
use App\Models\Event;
use App\Models\EventAttendance;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Event
 */
class EventResource extends JsonResource {
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array {
        $user = $request->user();

        /** @var EventAttendance|null $userAttendance */
        $userAttendance = $this->relationLoaded('attendances') ? $this->attendances->firstWhere('user_id', $user?->id) : null;

        $confirmedMembers = (int) ($this->confirmed_attendances_count ?? 0);
        $confirmedCompanions = (int) ($this->confirmed_companions_sum ?? 0);

        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'image' => $this->image,
            'itinerary' => $this->itinerary ?? [],
            'type' => $this->type?->value ?? (string) $this->type,
            'start_date' => $this->start_date?->toIso8601String(),
            'end_date' => $this->end_date?->toIso8601String(),
            'attendance_deadline' => $this->attendance_deadline?->toIso8601String(),
            'location' => $this->location,
            'address' => $this->address,
            'map_url' => $this->map_url,
            'is_public' => (bool) $this->is_public,
            'confirmed' => $userAttendance?->status === AttendanceStatus::Confirmed,
            'user_attendance_status' => $userAttendance?->status?->value ?? AttendanceStatus::Pending->value,
            'user_attendance' => $userAttendance ? [
                'status' => $userAttendance->status?->value ?? (string) $userAttendance->status,
                'companions_count' => (int) $userAttendance->companions_count,
                'performance_role' => $userAttendance->performance_role,
                'lunch_attending' => (bool) $userAttendance->lunch_attending,
                'notes' => $userAttendance->notes,
            ] : null,
            'attendees_count' => $confirmedMembers + $confirmedCompanions,
            'carriers_count' => (int) ($this->carriers_count ?? 0),
            'musicians_count' => (int) ($this->musicians_count ?? 0),
            'attendees' => $this->whenLoaded('confirmedAttendances', fn () => $this->confirmedAttendances
                ->sort(function (EventAttendance $a, EventAttendance $b) use ($user): int {
                    $timeComparison = ($b->updated_at?->getTimestamp() ?? 0) <=> ($a->updated_at?->getTimestamp() ?? 0);
                    if ($timeComparison !== 0) return $timeComparison;

                    $aIsSelf = $a->user_id === $user?->id ? 1 : 0;
                    $bIsSelf = $b->user_id === $user?->id ? 1 : 0;
                    if ($aIsSelf !== $bIsSelf) return $bIsSelf <=> $aIsSelf;

                    return $b->id <=> $a->id;
                })
                ->map(fn (EventAttendance $attendance) => [
                    'id' => $attendance->user?->id ?? $attendance->user_id,
                    'name' => $attendance->user?->name ?? '',
                    'surname' => $attendance->user?->surname,
                    'avatar' => $attendance->user?->avatar,
                    'companions_count' => (int) $attendance->companions_count,
                    'performance_role' => $attendance->performance_role,
                ])
                ->values()
                ->all()),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
