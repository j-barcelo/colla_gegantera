<?php

namespace App\Http\Requests\Api\Admin;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

abstract class EventRequest extends FormRequest {
    /**
     * Normalize multipart string inputs before validation runs.
     */
    protected function prepareForValidation(): void {
        if ($this->has('itinerary') && is_string($this->input('itinerary'))) {
            $decoded = json_decode((string) $this->input('itinerary'), true);
            if (is_array($decoded)) $this->merge(['itinerary' => $decoded]);
        }

        if ($this->has('remove_image') && is_string($this->input('remove_image'))) {
            $parsed = filter_var($this->input('remove_image'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed !== null) $this->merge(['remove_image' => $parsed]);
        }

        if ($this->has('trusted_colla_ids') && is_string($this->input('trusted_colla_ids'))) {
            $decoded = json_decode((string) $this->input('trusted_colla_ids'), true);
            if (is_array($decoded)) $this->merge(['trusted_colla_ids' => $decoded]);
        }
    }

    /**
     * Shared validation rules for event creation and update.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    protected function sharedRules(): array {
        return [
            'title' => ['required', 'string', 'max:255'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'attendance_deadline' => ['nullable', 'date', 'before_or_equal:start_date'],
            'location' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'map_url' => ['nullable', 'url', 'max:500'],
            'itinerary' => ['nullable', 'array'],
            'itinerary.*.time' => ['required_with:itinerary', 'string', 'max:50'],
            'itinerary.*.title' => ['required_with:itinerary', 'string', 'max:255'],
            'itinerary.*.location' => ['nullable', 'string', 'max:255'],
            'image' => ['nullable', 'image', 'mimes:webp,jpg,jpeg,png', 'max:5120'],
            'trusted_colla_ids' => ['nullable', 'array'],
            'trusted_colla_ids.*' => ['integer', 'exists:trusted_collas,id'],
        ];
    }
}
