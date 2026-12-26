<?php

namespace App\Models;

use Database\Factories\TrustedCollaFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'name',
    'api_url',
    'logo_url',
    'primary_color',
    'shared_secret',
    'can_send',
    'can_receive',
    'last_synced_at',
])]
#[Hidden(['shared_secret'])]
class TrustedColla extends Model {
    /** @use HasFactory<TrustedCollaFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array {
        return [
            'shared_secret' => 'encrypted',
            'can_send' => 'boolean',
            'can_receive' => 'boolean',
            'last_synced_at' => 'datetime',
        ];
    }
}
