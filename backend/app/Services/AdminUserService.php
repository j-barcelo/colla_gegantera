<?php

namespace App\Services;

use App\Enums\UserStatus;
use App\Models\Role;
use App\Models\User;
use App\Notifications\MemberInvitedNotification;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class AdminUserService {
    public function __construct(private readonly AvatarService $avatarService) {}

    /**
     * Return all registered and pending users ordered with active members first.
     *
     * @return Collection<int, User>
     */
    public function listUsers(): Collection {
        return User::with('roles')
            ->orderByRaw("CASE WHEN status = 'pending' THEN 1 ELSE 0 END, name ASC")
            ->get();
    }

    /**
     * Return the canonical and persisted roles available for assignment.
     *
     * @return array<int, array{name: string, slug: string, is_admin: bool}>
     */
    public function listAvailableRoles(): array {
        $persisted = Role::query()->orderBy('id')->get();
        $rolesBySlug = [];

        foreach (Role::CANONICAL_ROLES as $name) {
            $slug = Str::slug($name);
            $rolesBySlug[$slug] = [
                'name' => $name,
                'slug' => $slug,
                'is_admin' => Role::isAdminIdentifier($name),
            ];
        }

        foreach ($persisted as $role) {
            if (!isset($rolesBySlug[$role->slug])) {
                $rolesBySlug[$role->slug] = [
                    'name' => $role->name,
                    'slug' => $role->slug,
                    'is_admin' => Role::isAdminIdentifier($role->slug) || Role::isAdminIdentifier($role->name),
                ];
            }
        }

        return array_values($rolesBySlug);
    }

    /**
     * Create a pending user invitation with optional initial roles.
     *
     * @param  array<string, mixed>  $validated
     */
    public function inviteUser(array $validated): User {
        $user = User::create([
            'email' => strtolower((string) $validated['email']),
            'name' => $validated['name'] ?? null,
            'surname' => $validated['surname'] ?? null,
            'status' => UserStatus::Pending,
        ]);

        if (!empty($validated['roles'])) {
            $this->syncRolesFromNames($user, $validated['roles']);
        } else {
            $defaultRole = Role::firstOrCreate(
                ['slug' => Str::slug(Role::DEFAULT_MEMBER_ROLE)],
                ['name' => Role::DEFAULT_MEMBER_ROLE, 'type' => 'colla'],
            );
            $user->roles()->syncWithoutDetaching([$defaultRole->id]);
        }

        $user->notify(new MemberInvitedNotification);

        return $user->load('roles');
    }

    /**
     * Update a user's attributes and roles, enforcing self-admin protection.
     *
     * @param  array<string, mixed>  $validated
     *
     * @throws AuthorizationException
     */
    public function updateUser(User $actor, User $target, array $validated): User {
        $this->ensureSelfAdminProtection($actor, $target, $validated);
        $this->applyRolesUpdate($target, $validated);

        if (!empty($validated)) {
            $target->fill($validated);
        }

        $target->save();

        return $target->load('roles');
    }

    /**
     * Replace a user's avatar image on the public disk.
     */
    public function updateAvatar(User $target, UploadedFile $file): User {
        return $this->avatarService->replaceAvatar($target, $file)->load('roles');
    }

    /**
     * Delete a user or pending invitation and return whether it was pending.
     *
     * @throws AuthorizationException
     */
    public function deleteUser(User $actor, string $rawId): bool {
        $cleanId = (int) str_replace('pending_', '', $rawId);
        $target = User::findOrFail($cleanId);

        Gate::forUser($actor)->authorize('delete', $target);

        $isPending = $target->isPending();
        $target->delete();

        return $isPending;
    }

    /**
     * Prevent an administrator from removing their own administrator privileges.
     *
     * @param  array<string, mixed>  $validated
     *
     * @throws AuthorizationException
     */
    private function ensureSelfAdminProtection(User $actor, User $target, array $validated): void {
        if ((int) $actor->id !== (int) $target->id) return;

        $hasInvalidRoles = isset($validated['roles']) && !$this->hasAdminRole($validated['roles']);
        $hasInvalidRole = isset($validated['role']) && !Role::isAdminIdentifier((string) $validated['role']);

        if ($hasInvalidRoles || $hasInvalidRole) {
            throw new AuthorizationException(__('admin.self_admin_protection'));
        }
    }

    /**
     * @param  array<int, string>  $roles
     */
    private function hasAdminRole(array $roles): bool {
        foreach ($roles as $role) {
            if (Role::isAdminIdentifier($role)) return true;
        }

        return false;
    }

    /**
     * @param  array<int, string>  $roleNames
     */
    private function syncRolesFromNames(User $user, array $roleNames): void {
        $roleIds = array_map(function (string $roleName) {
            $slug = Str::slug($roleName);
            $type = Role::isAdminIdentifier($slug) ? 'system' : 'colla';

            return Role::firstOrCreate(['slug' => $slug], ['name' => $roleName, 'type' => $type])->id;
        }, $roleNames);

        $user->roles()->sync($roleIds);
    }

    private function syncRolesFromRoleString(User $user, string $role): void {
        if (Role::isAdminIdentifier($role)) {
            $adminRole = Role::firstOrCreate(['slug' => Role::ADMIN_SLUG], ['name' => Role::ADMIN_NAME, 'type' => 'system']);
            $user->roles()->syncWithoutDetaching([$adminRole->id]);

            return;
        }

        $adminRole = Role::whereIn('slug', ['admin', Role::ADMIN_SLUG])->first();
        if ($adminRole) {
            $user->roles()->detach($adminRole->id);
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function applyRolesUpdate(User $user, array &$validated): void {
        if (isset($validated['roles'])) {
            $this->syncRolesFromNames($user, $validated['roles']);
            unset($validated['roles'], $validated['role']);

            return;
        }

        if (isset($validated['role'])) {
            $this->syncRolesFromRoleString($user, (string) $validated['role']);
            unset($validated['role']);
        }
    }
}
