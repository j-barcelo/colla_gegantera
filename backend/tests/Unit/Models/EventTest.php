<?php

namespace Tests\Unit\Models;

use App\Enums\EventType;
use App\Models\Event;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class EventTest extends TestCase {
    use RefreshDatabase;

    public function test_event_casts_dates_booleans_and_type_enum(): void {
        $itinerary = [['time' => '09:30h', 'title' => 'Plantada', 'location' => 'Plaça Major']];
        $event = Event::factory()->create([
            'type' => EventType::Assaig,
            'is_public' => false,
            'image' => 'https://example.org/poster.jpg',
            'itinerary' => $itinerary,
        ]);

        $fresh = $event->fresh();

        $this->assertSame(EventType::Assaig, $fresh->type);
        $this->assertFalse($fresh->is_public);
        $this->assertSame('https://example.org/poster.jpg', $fresh->image);
        $this->assertSame($itinerary, $fresh->itinerary);
        $this->assertInstanceOf(Carbon::class, $fresh->start_date);
        $this->assertInstanceOf(Carbon::class, $fresh->end_date);
        $this->assertInstanceOf(Carbon::class, $fresh->attendance_deadline);
    }

    public function test_upcoming_scope_excludes_past_events_and_orders_chronologically(): void {
        Event::factory()->past()->create(['title' => 'Past Event']);
        $later = Event::factory()->create([
            'title' => 'Later Event',
            'start_date' => now()->addDays(10),
        ]);
        $sooner = Event::factory()->create([
            'title' => 'Sooner Event',
            'start_date' => now()->addDays(2),
        ]);

        $upcoming = Event::upcoming()->get();

        $this->assertCount(2, $upcoming);
        $this->assertSame([$sooner->id, $later->id], $upcoming->pluck('id')->all());
    }

    public function test_public_only_scope_excludes_private_events(): void {
        $publicEvent = Event::factory()->publicOnly()->create();
        Event::factory()->privateOnly()->create();

        $results = Event::publicOnly()->get();

        $this->assertCount(1, $results);
        $this->assertTrue($results->first()->is($publicEvent));
    }
}
