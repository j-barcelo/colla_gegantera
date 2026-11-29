<?php

namespace App\Http\Requests\Api\Admin;

use App\Enums\EventType;
use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

class UpdateEventRequest extends EventRequest {
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool {
        $target = $this->route('event');

        return $target instanceof Event && ($this->user()?->can('update', $target) ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array {
        return [
            'type' => ['sometimes', Rule::enum(EventType::class)],
            'remove_image' => ['nullable', 'boolean'],
            ...$this->sharedRules(),
        ];
    }
}
