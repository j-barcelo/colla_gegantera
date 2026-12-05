<?php

namespace App\Models;

use App\Enums\AttendanceStatus;
use Database\Factories\EventAttendanceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $event_id
 * @property int $user_id
 * @property AttendanceStatus $status
 * @property int $companions_count
 * @property string|null $performance_role
 * @property bool $lunch_attending
 * @property string|null $notes
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'event_id',
    'user_id',
    'status',
    'companions_count',
    'performance_role',
    'lunch_attending',
    'notes',
])]
class EventAttendance extends Model {
    /** @use HasFactory<EventAttendanceFactory> */
    use HasFactory;

    /**
     * The model's default attribute values.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => AttendanceStatus::Pending->value,
        'companions_count' => 0,
        'lunch_attending' => false,
    ];

    /**
     * Event associated with this attendance record.
     *
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo {
        return $this->belongsTo(Event::class);
    }

    /**
     * Member who registered this attendance record.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo {
        return $this->belongsTo(User::class);
    }

    /**
     * Filter confirmed attendance responses.
     *
     * @param  Builder<EventAttendance>  $query
     * @return Builder<EventAttendance>
     */
    #[Scope]
    protected function confirmed(Builder $query): Builder {
        return $query->where('status', AttendanceStatus::Confirmed);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array {
        return [
            'status' => AttendanceStatus::class,
            'companions_count' => 'integer',
            'lunch_attending' => 'boolean',
        ];
    }
}
