<?php

namespace App\Http\Requests\Api\Admin;

use App\Services\LocaleService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLocaleRequest extends FormRequest {
    /**
     * Only administrators can update the colla default locale.
     */
    public function authorize(): bool {
        return $this->user()?->isAdmin() ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(LocaleService $localeService): array {
        return [
            'locale' => ['required', 'string', Rule::in($localeService->getActiveLocaleCodes())],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array {
        return [
            'locale.in' => __('admin.locale_invalid'),
        ];
    }
}
