<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class UserSeeder extends Seeder {
    /**
     * Seed canonical roles and random colla users via factories.
     */
    public function run(): void {
        foreach (Role::CANONICAL_ROLES as $roleName) {
            $isAdmin = Role::isAdminIdentifier($roleName);
            $slug = $isAdmin ? Role::ADMIN_SLUG : Str::slug($roleName);

            Role::firstOrCreate(
                ['slug' => $slug],
                [
                    'name' => $roleName,
                    'type' => $isAdmin ? 'system' : 'colla',
                ],
            );
        }

        $collaRoles = Role::where('type', 'colla')->get();

        // Create administrator accounts
        User::factory()->admin()->count(2)->create();

        // Create active colla members and assign 1 or 2 random colla roles to each
        $members = User::factory()->count(10)->create();

        if ($collaRoles->isNotEmpty()) {
            $members->each(function (User $member, int $index) use ($collaRoles) {
                $count = $index < 5 ? random_int(1, min(2, $collaRoles->count())) : 1;
                $member->roles()->syncWithoutDetaching($collaRoles->random($count)->pluck('id')->all());
            });
        }

        // Create pending user invitations
        User::factory()->pending()->count(2)->create();
    }
}
