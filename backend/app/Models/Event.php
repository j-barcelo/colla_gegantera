<?php

namespace App\Models;

use App\Enums\AttendanceStatus;
use App\Enums\EventType;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'user_id',
    'title',
    'description',
    'image',
    'itinerary',
    'type',
    'start_date',
    'end_date',
    'attendance_deadline',
    'location',
    'address',
    'map_url',
    'is_public',
])]
class Event extends Model {
    /** @use HasFactory<EventFactory> */
    use HasFactory;

    /**
     * The model's default attribute values.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'type' => EventType::Trobada->value,
        'is_public' => true,
    ];

    /**
     * User who created the event.
     *
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Member attendance responses registered for this event.
     *
     * @return HasMany<EventAttendance, $this>
     */
    public function attendances(): HasMany {
        return $this->hasMany(EventAttendance::class);
    }

    /**
     * Confirmed member attendance responses for this event.
     *
     * @return HasMany<EventAttendance, $this>
     */
    public function confirmedAttendances(): HasMany {
        return $this->hasMany(EventAttendance::class)
            ->where('status', AttendanceStatus::Confirmed)
            ->orderByDesc('updated_at')
            ->orderByDesc('id');
    }

    /**
     * Filter upcoming events ordered chronologically.
     *
     * @param  Builder<Event>  $query
     * @return Builder<Event>
     */
    #[Scope]
    protected function upcoming(Builder $query): Builder {
        return $query->where('start_date', '>=', now()->startOfDay())->orderBy('start_date');
    }

    /**
     * Filter events visible on the public website.
     *
     * @param  Builder<Event>  $query
     * @return Builder<Event>
     */
    #[Scope]
    protected function publicOnly(Builder $query): Builder {
        return $query->where('is_public', true);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array {
        return [
            'type' => EventType::class,
            'itinerary' => 'array',
            'start_date' => 'datetime',
            'end_date' => 'datetime',
            'attendance_deadline' => 'datetime',
            'is_public' => 'boolean',
        ];
    }
}
