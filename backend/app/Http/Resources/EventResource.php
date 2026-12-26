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
            'source_colla' => $this->whenLoaded('trustedColla', fn () => $this->trustedColla ? [
                'id' => $this->trustedColla->id,
                'name' => $this->trustedColla->name,
                'api_url' => $this->trustedColla->api_url,
                'logo_url' => $this->trustedColla->logo_url,
            ] : null),
            'shared_colla_ids' => $this->whenLoaded('sharedCollas', fn () => $this->sharedCollas
                ->pluck('id')
                ->map(fn ($id): int => (int) $id)
                ->values()
                ->all()),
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
            'attendees' => $this->whenLoaded('confirmedAttendances', fn () => $this->formatConfirmedAttendees($user?->id)),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function formatConfirmedAttendees(?int $userId): array {
        return $this->confirmedAttendances
            ->sort(function (EventAttendance $a, EventAttendance $b) use ($userId): int {
                $timeComparison = ($b->updated_at?->getTimestamp() ?? 0) <=> ($a->updated_at?->getTimestamp() ?? 0);
                if ($timeComparison !== 0) return $timeComparison;

                $aIsSelf = $a->user_id === $userId ? 1 : 0;
                $bIsSelf = $b->user_id === $userId ? 1 : 0;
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
            ->all();
    }
}
