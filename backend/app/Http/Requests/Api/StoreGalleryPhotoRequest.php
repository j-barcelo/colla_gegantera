<?php

namespace App\Http\Requests\Api;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreGalleryPhotoRequest extends FormRequest {
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool {
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array {
        return [
            'image' => ['required', 'image', 'mimes:webp,jpg,jpeg,png', 'max:5120'],
            'thumbnail' => ['nullable', 'image', 'mimes:webp,jpg,jpeg,png', 'max:1024'],
        ];
    }
}
