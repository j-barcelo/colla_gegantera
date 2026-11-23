<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['name', 'slug', 'description', 'type'])]
class Role extends Model {
    use HasFactory;

    public const string ADMIN_NAME = 'Administració';
    public const string ADMIN_SLUG = 'administracio';
    public const string DEFAULT_MEMBER_ROLE = 'Portadors';

    /**
     * Canonical roles available across any colla.
     *
     * @var array<int, string>
     */
    public const array CANONICAL_ROLES = [
        self::ADMIN_NAME,
        'Cap de colla',
        self::DEFAULT_MEMBER_ROLE,
        'Músics',
        'Xarxes socials',
    ];

    /**
     * Determine whether a role name or slug represents administrator privileges.
     */
    public static function isAdminIdentifier(string $role): bool {
        return in_array(strtolower($role), ['admin', self::ADMIN_SLUG], true) || $role === self::ADMIN_NAME;
    }

    /**
     * Users assigned to this role.
     *
     * @return BelongsToMany<User, $this>
     */
    public function users(): BelongsToMany {
        return $this->belongsToMany(User::class);
    }
}
