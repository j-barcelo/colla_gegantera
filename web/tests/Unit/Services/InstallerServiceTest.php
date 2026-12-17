<?php

namespace Web\Tests\Unit\Services;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use Web\Services\InstallerService;

class InstallerServiceTest extends TestCase {
    use RefreshDatabase;

    public function test_updates_environment_file_values_correctly(): void {
        $tempEnv = tempnam(sys_get_temp_dir(), 'env_test_');
        file_put_contents($tempEnv, "APP_NAME=Laravel\nDB_CONNECTION=sqlite\n# DB_HOST=127.0.0.1\n# DB_DATABASE=laravel\n");

        try {
            $service = new InstallerService;
            $service->updateEnvironmentFile($tempEnv, [
                'DB_CONNECTION' => 'mysql',
                'DB_HOST' => 'localhost',
                'DB_DATABASE' => 'colla_db',
                'APP_NAME' => 'Colla Gegantera',
                'NEW_KEY' => 'custom_value',
            ]);

            $updatedContent = (string) file_get_contents($tempEnv);

            $this->assertStringContainsString('DB_CONNECTION=mysql', $updatedContent);
            $this->assertStringContainsString('DB_HOST=localhost', $updatedContent);
            $this->assertStringContainsString('DB_DATABASE=colla_db', $updatedContent);
            $this->assertStringContainsString('APP_NAME="Colla Gegantera"', $updatedContent);
            $this->assertStringContainsString('NEW_KEY=custom_value', $updatedContent);
        } finally {
            if (file_exists($tempEnv)) unlink($tempEnv);
        }
    }

    public function test_is_installed_returns_false_when_no_admin_exists(): void {
        $service = new InstallerService;
        $this->assertFalse($service->isInstalled());
    }

    public function test_is_installed_returns_true_when_admin_user_exists(): void {
        User::factory()->admin()->create();

        $service = new InstallerService;
        $this->assertTrue($service->isInstalled());
    }

    public function test_install_creates_admin_and_updates_env_file(): void {
        $tempEnv = tempnam(sys_get_temp_dir(), 'env_install_');
        file_put_contents($tempEnv, "APP_NAME=Laravel\nAPP_URL=http://localhost:8000\nDB_CONNECTION=mysql\nDB_DATABASE=colla_gegantera\n");

        try {
            $service = new InstallerService;
            $admin = $service->install([
                'app_url' => 'https://gegants.example.cat/colla/',
                'db_connection' => 'sqlite',
                'admin_name' => 'Carles',
                'admin_surname' => 'Gegant',
                'admin_email' => 'carles@colla.cat',
                'admin_password' => 'secret1234',
                'colla_name' => 'Colla del Poble',
                'primary_color' => '#2563eb',
            ], $tempEnv);

            $updatedEnv = (string) file_get_contents($tempEnv);

            $this->assertSame('Carles', $admin->name);
            $this->assertSame('carles@colla.cat', $admin->email);
            $this->assertTrue($admin->isAdmin());
            $this->assertStringContainsString('APP_NAME="Colla del Poble"', $updatedEnv);
            $this->assertStringContainsString('APP_URL=https://gegants.example.cat/colla', $updatedEnv);
            $this->assertStringContainsString('DB_CONNECTION=sqlite', $updatedEnv);
            $this->assertStringContainsString('DB_DATABASE=' . database_path('database.sqlite'), $updatedEnv);
            $this->assertStringNotContainsString('DB_DATABASE=colla_gegantera', $updatedEnv);
        } finally {
            if (file_exists($tempEnv)) unlink($tempEnv);
        }
    }

    public function test_install_persists_optional_smtp_settings_when_enabled(): void {
        $tempEnv = tempnam(sys_get_temp_dir(), 'env_smtp_');
        file_put_contents($tempEnv, "APP_NAME=Laravel\nDB_CONNECTION=sqlite\nMAIL_MAILER=log\nMAIL_SCHEME=null\nMAIL_HOST=127.0.0.1\nMAIL_PORT=2525\nMAIL_USERNAME=null\nMAIL_PASSWORD=null\nMAIL_FROM_ADDRESS=\"hello@example.com\"\n");

        try {
            $service = new InstallerService;
            $service->install([
                'db_connection' => 'sqlite',
                'mail_mailer' => 'smtp',
                'mail_host' => 'smtp.colla.cat',
                'mail_port' => 465,
                'mail_scheme' => 'smtps',
                'mail_username' => 'no-reply@colla.cat',
                'mail_password' => 's3cr3t#pass',
                'mail_from_address' => 'no-reply@colla.cat',
                'admin_name' => 'Carles',
                'admin_email' => 'carles@colla.cat',
                'admin_password' => 'secret1234',
                'colla_name' => 'Colla del Poble',
                'primary_color' => '#2563eb',
            ], $tempEnv);

            $updatedEnv = (string) file_get_contents($tempEnv);

            $this->assertStringContainsString('MAIL_MAILER=smtp', $updatedEnv);
            $this->assertStringContainsString('MAIL_HOST=smtp.colla.cat', $updatedEnv);
            $this->assertStringContainsString('MAIL_PORT=465', $updatedEnv);
            $this->assertStringContainsString('MAIL_SCHEME=smtps', $updatedEnv);
            $this->assertStringContainsString('MAIL_USERNAME=no-reply@colla.cat', $updatedEnv);
            $this->assertStringContainsString('MAIL_PASSWORD="s3cr3t#pass"', $updatedEnv);
            $this->assertStringContainsString('MAIL_FROM_ADDRESS=no-reply@colla.cat', $updatedEnv);
        } finally {
            if (file_exists($tempEnv)) unlink($tempEnv);
        }
    }

    public function test_install_persists_sendmail_and_derives_from_address_from_app_url(): void {
        $tempEnv = tempnam(sys_get_temp_dir(), 'env_sendmail_');
        file_put_contents($tempEnv, "APP_NAME=Laravel\nAPP_URL=http://localhost:8000\nDB_CONNECTION=sqlite\nMAIL_MAILER=log\nMAIL_FROM_ADDRESS=\"hello@example.com\"\n");

        try {
            $service = new InstallerService;
            $service->install([
                'app_url' => 'https://gegants.example.cat/colla',
                'db_connection' => 'sqlite',
                'mail_mailer' => 'sendmail',
                'admin_name' => 'Carles',
                'admin_email' => 'carles@colla.cat',
                'admin_password' => 'secret1234',
                'colla_name' => 'Colla del Poble',
                'primary_color' => '#2563eb',
            ], $tempEnv);

            $updatedEnv = (string) file_get_contents($tempEnv);

            $this->assertStringContainsString('MAIL_MAILER=sendmail', $updatedEnv);
            $this->assertStringContainsString('MAIL_FROM_ADDRESS=no-reply@gegants.example.cat', $updatedEnv);
        } finally {
            if (file_exists($tempEnv)) unlink($tempEnv);
        }
    }
}
