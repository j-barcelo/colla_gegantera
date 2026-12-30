<?php

namespace App\Http\Resources;

use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
class UserResource extends JsonResource {
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array {
        $rolesList = [];
        $roleSlugs = [];

        if ($this->exists && $this->relationLoaded('roles')) {
            $rolesList = $this->roles->pluck('name')->values()->all();
            $roleSlugs = $this->roles->pluck('slug')->filter()->values()->all();
        } elseif ($this->exists) {
            $roles = $this->roles()->get(['name', 'slug']);
            $rolesList = $roles->pluck('name')->values()->all();
            $roleSlugs = $roles->pluck('slug')->filter()->values()->all();
        }

        if (empty($rolesList)) {
            $rolesList = $this->isAdmin() ? [Role::ADMIN_NAME] : [Role::DEFAULT_MEMBER_ROLE];
        }

        if (empty($roleSlugs)) {
            $roleSlugs = $this->isAdmin() ? [Role::ADMIN_SLUG] : [Role::DEFAULT_MEMBER_SLUG];
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'surname' => $this->surname,
            'username' => $this->username,
            'email' => $this->email,
            'status' => $this->status?->value ?? (string) $this->status,
            'is_pending' => $this->isPending(),
            'role' => $this->isAdmin() ? 'admin' : 'member',
            'roles' => $rolesList,
            'role_slugs' => $roleSlugs,
            'phone' => $this->phone,
            'address' => $this->address,
            'avatar' => $this->avatar,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
