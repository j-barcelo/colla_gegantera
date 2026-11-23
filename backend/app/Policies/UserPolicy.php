<?php

namespace App\Policies;

use App\Models\User;
use Illuminate\Auth\Access\Response;

class UserPolicy {
    /**
     * Determine whether the user can view the list of users.
     */
    public function viewAny(User $actor): bool {
        return $actor->isAdmin();
    }

    /**
     * Determine whether the user can invite/create users.
     */
    public function create(User $actor): bool {
        return $actor->isAdmin();
    }

    /**
     * Determine whether the user can update the target user.
     */
    public function update(User $actor, User $target): bool {
        return $actor->isAdmin();
    }

    /**
     * Determine whether the user can delete the target user or invitation.
     */
    public function delete(User $actor, User $target): Response {
        if (!$actor->isAdmin()) {
            return Response::deny();
        }

        if ((int) $actor->id === (int) $target->id) {
            return Response::deny(__('admin.cannot_delete_self'));
        }

        return Response::allow();
    }
}
