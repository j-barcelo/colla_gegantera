<?php

namespace App\Http\Requests\Api\Admin;

use App\Services\BrandingService;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateBrandingRequest extends FormRequest {
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool {
        return $this->user()?->isAdmin() ?? false;
    }

    /**
     * Normalize multipart string booleans before validation runs.
     */
    protected function prepareForValidation(): void {
        if ($this->has('remove_logo') && is_string($this->input('remove_logo'))) {
            $parsed = filter_var($this->input('remove_logo'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed !== null) $this->merge(['remove_logo' => $parsed]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array {
        return [
            'colla_name' => ['required', 'string', 'max:120'],
            'primary_color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'colla_logo' => BrandingService::logoValidationRules(),
            'remove_logo' => ['nullable', 'boolean'],
        ];
    }
}
