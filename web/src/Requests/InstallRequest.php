<?php

namespace Web\Requests;

use App\Services\BrandingService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class InstallRequest extends FormRequest {
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array {
        $requiresServerCredentials = Rule::requiredIf(
            fn (): bool => in_array($this->input('db_connection'), ['mysql', 'pgsql'], true),
        );
        $requiresSmtp = Rule::requiredIf(
            fn (): bool => $this->input('mail_mailer') === 'smtp',
        );

        return [
            'app_url' => ['nullable', 'string', 'url:http,https', 'max:255'],
            'db_connection' => ['required', 'string', Rule::in(['sqlite', 'mysql', 'pgsql'])],
            'db_host' => ['nullable', $requiresServerCredentials, 'string', 'max:255'],
            'db_port' => ['nullable', $requiresServerCredentials, 'integer', 'min:1', 'max:65535'],
            'db_database' => ['nullable', $requiresServerCredentials, 'string', 'max:255'],
            'db_username' => ['nullable', $requiresServerCredentials, 'string', 'max:255'],
            'db_password' => ['nullable', 'string', 'max:255'],
            'mail_mailer' => ['nullable', 'string', Rule::in(['sendmail', 'smtp'])],
            'mail_host' => ['nullable', $requiresSmtp, 'string', 'max:255'],
            'mail_port' => ['nullable', $requiresSmtp, 'integer', 'min:1', 'max:65535'],
            'mail_scheme' => ['nullable', 'string', Rule::in(['smtp', 'smtps'])],
            'mail_username' => ['nullable', 'string', 'max:255'],
            'mail_password' => ['nullable', 'string', 'max:255'],
            'mail_from_address' => ['nullable', $requiresSmtp, 'string', 'email', 'max:255'],
            'admin_name' => ['required', 'string', 'max:255'],
            'admin_surname' => ['nullable', 'string', 'max:255'],
            'admin_email' => ['required', 'string', 'email', 'max:255'],
            'admin_password' => ['required', 'string', 'min:8', 'confirmed'],
            'colla_name' => ['required', 'string', 'max:120'],
            'primary_color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'colla_logo' => BrandingService::logoValidationRules(),
        ];
    }
}
