<?php

namespace Tests\Unit\Policies;

use App\Models\Event;
use App\Models\User;
use App\Policies\EventPolicy;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventPolicyTest extends TestCase {
    use RefreshDatabase;

    private EventPolicy $policy;

    protected function setUp(): void {
        parent::setUp();
        $this->policy = new EventPolicy;
    }

    public function test_admin_can_create_update_and_delete_events(): void {
        $admin = User::factory()->admin()->create();
        $event = Event::factory()->create();

        $this->assertTrue($this->policy->create($admin));
        $this->assertTrue($this->policy->update($admin, $event));
        $this->assertTrue($this->policy->delete($admin, $event));
    }

    public function test_non_admin_member_cannot_create_update_or_delete_events(): void {
        $member = User::factory()->create();
        $event = Event::factory()->create();

        $this->assertFalse($this->policy->create($member));
        $this->assertFalse($this->policy->update($member, $event));
        $this->assertFalse($this->policy->delete($member, $event));
    }
}
