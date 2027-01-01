<?php

namespace App\Http\Requests\Api\CollaLink;

use App\Enums\EventType;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReceiveSharedEventRequest extends FormRequest {
    public function authorize(): bool {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array {
        return [
            'external_uid' => ['required', 'string', 'max:150'],
            'type' => ['required', 'string', Rule::in([EventType::Trobada->value])],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'attendance_deadline' => ['nullable', 'date', 'before_or_equal:start_date'],
            'location' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'map_url' => ['nullable', 'url', 'max:500'],
            'itinerary' => ['nullable', 'array'],
            'itinerary.*.time' => ['required_with:itinerary', 'string', 'max:50'],
            'itinerary.*.title' => ['required_with:itinerary', 'string', 'max:255'],
            'itinerary.*.location' => ['nullable', 'string', 'max:255'],
            'poster_url' => ['nullable', 'url', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array {
        return [
            'type.in' => __('colla_links.only_trobada_allowed'),
        ];
    }
}
