<?php

namespace App\Http\Resources;

use App\Models\TrustedColla;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TrustedColla
 */
class TrustedCollaResource extends JsonResource {
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'api_url' => $this->api_url,
            'logo_url' => $this->logo_url,
            'primary_color' => $this->primary_color,
            'can_send' => (bool) $this->can_send,
            'can_receive' => (bool) $this->can_receive,
            'last_synced_at' => $this->last_synced_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
