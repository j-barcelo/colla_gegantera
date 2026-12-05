<?php

namespace App\Http\Requests\Api;

use App\Enums\AttendanceStatus;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEventAttendanceRequest extends FormRequest {
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array {
        return [
            'status' => ['required', Rule::enum(AttendanceStatus::class)],
            'companions_count' => ['nullable', 'integer', 'min:0', 'max:20'],
            'performance_role' => ['nullable', 'string', 'max:50'],
            'lunch_attending' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
