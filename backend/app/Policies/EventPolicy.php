<?php

namespace App\Policies;

use App\Models\Event;
use App\Models\User;

class EventPolicy {
    /**
     * Determine whether the user can create events.
     */
    public function create(User $actor): bool {
        return $actor->isAdmin();
    }

    /**
     * Determine whether the user can update the event.
     */
    public function update(User $actor, Event $event): bool {
        return $actor->isAdmin();
    }

    /**
     * Determine whether the user can delete the event.
     */
    public function delete(User $actor, Event $event): bool {
        return $actor->isAdmin();
    }
}
