<?php

namespace Web\Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Services\BrandingService;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;
use Web\Services\InstallerService;

class InstallTest extends TestCase {
    use RefreshDatabase;

    private const string INSTALL_URL = '/install';
    private const string TEST_DATABASE_URL = '/install/test-database';
    private const string HOME_URL = '/';
    private const string ADMIN_NAME = 'Joan';
    private const string ADMIN_SURNAME = 'Geganter';
    private const string ADMIN_EMAIL = 'admin@geganters.cat';
    private const string ADMIN_PASSWORD = 'password1234';
    private const string COLLA_NAME = 'Gegants de Prova';
    private const string PRIMARY_COLOR = '#1d4ed8';

    public function test_home_redirects_to_install_when_application_is_not_installed(): void {
        $response = $this->get(self::HOME_URL);

        $response->assertRedirect(self::INSTALL_URL);
    }

    public function test_api_returns_503_when_application_is_not_installed(): void {
        $response = $this->getJson('/api/message');

        $response->assertStatus(503)->assertJson(['message' => 'L\'aplicació encara no està instal·lada.', 'installed' => false]);
    }

    public function test_install_page_renders_when_application_is_not_installed(): void {
        $response = $this->get(self::INSTALL_URL);

        $response->assertOk()
            ->assertViewIs('install')
            ->assertViewHas('detectedAppUrl')
            ->assertSee(__('web::install.heading'))
            ->assertSee('data-app-url=', false);
    }

    public function test_can_complete_installation_with_sqlite_and_create_admin_user(): void {
        Storage::fake('public');
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        $logo = UploadedFile::fake()->image('logo.png', 300, 150);

        $response = $this->post(self::INSTALL_URL, [
            'db_connection' => 'sqlite',
            'admin_name' => self::ADMIN_NAME,
            'admin_surname' => self::ADMIN_SURNAME,
            'admin_email' => self::ADMIN_EMAIL,
            'admin_password' => self::ADMIN_PASSWORD,
            'admin_password_confirmation' => self::ADMIN_PASSWORD,
            'colla_name' => self::COLLA_NAME,
            'primary_color' => self::PRIMARY_COLOR,
            'colla_logo' => $logo,
        ]);

        $response->assertRedirect(self::HOME_URL);

        $admin = User::query()->where('email', self::ADMIN_EMAIL)->first();

        $this->assertNotNull($admin);
        $this->assertSame(self::ADMIN_NAME, $admin->name);
        $this->assertSame(self::ADMIN_SURNAME, $admin->surname);
        $this->assertTrue($admin->isAdmin());
        $this->assertTrue(Hash::check(self::ADMIN_PASSWORD, $admin->password));

        $logoUrl = Setting::query()->where('key', BrandingService::KEY_LOGO_PATH)->value('value');
        $this->assertSame(self::COLLA_NAME, Setting::query()->where('key', BrandingService::KEY_COLLA_NAME)->value('value'));
        $this->assertSame(self::PRIMARY_COLOR, Setting::query()->where('key', BrandingService::KEY_PRIMARY_COLOR)->value('value'));
        $this->assertIsString($logoUrl);
        $this->assertStringStartsWith('/storage/branding/', $logoUrl);
        $disk->assertExists(Str::after($logoUrl, '/storage/'));

        $this->get(self::HOME_URL)
            ->assertOk()
            ->assertSee(self::COLLA_NAME)
            ->assertSee('--cl-primary: ' . self::PRIMARY_COLOR, false)
            ->assertSee($logoUrl, false);
    }

    public function test_install_routes_redirect_to_home_when_application_is_already_installed(): void {
        User::factory()->admin()->create();

        $this->get(self::HOME_URL)->assertOk()->assertViewIs('home');
        $this->get(self::INSTALL_URL)->assertRedirect(self::HOME_URL);
        $this->post(self::INSTALL_URL, [
            'db_connection' => 'sqlite',
            'admin_name' => 'Another',
            'admin_email' => 'another@geganters.cat',
            'admin_password' => self::ADMIN_PASSWORD,
            'admin_password_confirmation' => self::ADMIN_PASSWORD,
            'colla_name' => self::COLLA_NAME,
            'primary_color' => self::PRIMARY_COLOR,
        ])->assertRedirect(self::HOME_URL);

        $this->assertDatabaseCount('users', 1);
    }

    public function test_install_fails_when_required_fields_are_missing(): void {
        $response = $this->from(self::INSTALL_URL)->post(self::INSTALL_URL, [
            'app_url' => 'not-a-valid-url',
            'db_connection' => 'invalid-driver',
            'admin_name' => '',
            'admin_email' => 'not-an-email',
            'admin_password' => 'short',
            'admin_password_confirmation' => 'mismatch',
            'colla_name' => '',
            'primary_color' => 'invalid-hex',
        ]);

        $response->assertRedirect(self::INSTALL_URL)->assertSessionHasErrors([
            'app_url',
            'db_connection',
            'admin_name',
            'admin_email',
            'admin_password',
            'colla_name',
            'primary_color',
        ]);
    }

    public function test_install_requires_server_credentials_when_mysql_or_pgsql_is_selected(): void {
        $response = $this->from(self::INSTALL_URL)->post(self::INSTALL_URL, [
            'db_connection' => 'mysql',
            'db_host' => '',
            'db_port' => '',
            'db_database' => '',
            'db_username' => '',
            'admin_name' => self::ADMIN_NAME,
            'admin_email' => self::ADMIN_EMAIL,
            'admin_password' => self::ADMIN_PASSWORD,
            'admin_password_confirmation' => self::ADMIN_PASSWORD,
            'colla_name' => self::COLLA_NAME,
            'primary_color' => self::PRIMARY_COLOR,
        ]);

        $response->assertRedirect(self::INSTALL_URL)->assertSessionHasErrors(['db_host', 'db_port', 'db_database', 'db_username']);
    }

    public function test_install_handles_installer_service_exceptions(): void {
        $mockInstaller = $this->createMock(InstallerService::class);
        $mockInstaller->method('install')->willThrowException(new \RuntimeException('Connexió fallida'));
        $this->app->instance(InstallerService::class, $mockInstaller);

        $response = $this->from(self::INSTALL_URL)->post(self::INSTALL_URL, [
            'db_connection' => 'sqlite',
            'admin_name' => self::ADMIN_NAME,
            'admin_email' => self::ADMIN_EMAIL,
            'admin_password' => self::ADMIN_PASSWORD,
            'admin_password_confirmation' => self::ADMIN_PASSWORD,
            'colla_name' => self::COLLA_NAME,
            'primary_color' => self::PRIMARY_COLOR,
        ]);

        $response->assertRedirect(self::INSTALL_URL)
            ->assertSessionHasErrors('db_connection');
    }

    public function test_can_complete_installation_with_sanitized_svg_logo(): void {
        Storage::fake('public');
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        $svgContent = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)"><script>alert(2)</script><rect width="100" height="100" fill="#00aae3"/></svg>';
        $logo = UploadedFile::fake()->createWithContent('escut.svg', $svgContent);

        $response = $this->post(self::INSTALL_URL, [
            'db_connection' => 'sqlite',
            'admin_name' => self::ADMIN_NAME,
            'admin_email' => self::ADMIN_EMAIL,
            'admin_password' => self::ADMIN_PASSWORD,
            'admin_password_confirmation' => self::ADMIN_PASSWORD,
            'colla_name' => self::COLLA_NAME,
            'primary_color' => self::PRIMARY_COLOR,
            'colla_logo' => $logo,
        ]);

        $response->assertRedirect(self::HOME_URL);

        $logoUrl = Setting::query()->where('key', BrandingService::KEY_LOGO_PATH)->value('value');
        $this->assertIsString($logoUrl);
        $this->assertStringEndsWith('.svg', $logoUrl);

        $storedPath = Str::after($logoUrl, '/storage/');
        $disk->assertExists($storedPath);

        $storedContent = (string) $disk->get($storedPath);
        $this->assertStringContainsString('<rect', $storedContent);
        $this->assertStringNotContainsString('<script', $storedContent);
        $this->assertStringNotContainsString('onload', $storedContent);
    }

    public function test_rejects_invalid_svg_logo_upload(): void {
        $invalidSvg = UploadedFile::fake()->createWithContent('broken.svg', '<html>not an svg</html>');

        $response = $this->from(self::INSTALL_URL)->post(self::INSTALL_URL, [
            'db_connection' => 'sqlite',
            'admin_name' => self::ADMIN_NAME,
            'admin_email' => self::ADMIN_EMAIL,
            'admin_password' => self::ADMIN_PASSWORD,
            'admin_password_confirmation' => self::ADMIN_PASSWORD,
            'colla_name' => self::COLLA_NAME,
            'primary_color' => self::PRIMARY_COLOR,
            'colla_logo' => $invalidSvg,
        ]);

        $response->assertRedirect(self::INSTALL_URL)->assertSessionHasErrors('colla_logo');
    }

    public function test_smtp_validation_requires_fields_and_does_not_flash_passwords(): void {
        $response = $this->from(self::INSTALL_URL)->post(self::INSTALL_URL, [
            'db_connection' => 'sqlite',
            'db_password' => 'secret-db',
            'mail_mailer' => 'smtp',
            'mail_host' => '',
            'mail_port' => '',
            'mail_password' => 'secret-smtp',
            'mail_from_address' => '',
            'admin_name' => self::ADMIN_NAME,
            'admin_email' => self::ADMIN_EMAIL,
            'admin_password' => self::ADMIN_PASSWORD,
            'admin_password_confirmation' => self::ADMIN_PASSWORD,
            'colla_name' => self::COLLA_NAME,
            'primary_color' => self::PRIMARY_COLOR,
        ]);

        $response->assertRedirect(self::INSTALL_URL)
            ->assertSessionHasErrors(['mail_host', 'mail_port', 'mail_from_address']);

        $oldInput = session()->getOldInput();
        $this->assertArrayNotHasKey('mail_password', $oldInput);
        $this->assertArrayNotHasKey('db_password', $oldInput);
        $this->assertArrayNotHasKey('admin_password', $oldInput);
    }

    public function test_database_connection_check_succeeds_for_sqlite_before_install(): void {
        config(['cache.default' => 'database']);

        $this->postJson(self::TEST_DATABASE_URL, ['db_connection' => 'sqlite'])
            ->assertOk()
            ->assertExactJson(['ok' => true]);

        $this->assertSame('file', config('cache.default'));
    }

    public function test_database_connection_check_validates_server_credentials(): void {
        $this->postJson(self::TEST_DATABASE_URL, ['db_connection' => 'mysql'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['db_host', 'db_port', 'db_database', 'db_username']);

        $this->postJson(self::TEST_DATABASE_URL, ['db_connection' => 'oracle'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['db_connection']);
    }

    public function test_database_connection_check_returns_422_on_failure(): void {
        $mockInstaller = $this->createMock(InstallerService::class);
        $mockInstaller->method('isInstalled')->willReturn(false);
        $mockInstaller->method('testDatabaseConnection')->willThrowException(new \RuntimeException('Access denied'));
        $this->app->instance(InstallerService::class, $mockInstaller);

        $this->postJson(self::TEST_DATABASE_URL, [
            'db_connection' => 'mysql',
            'db_host' => '127.0.0.1',
            'db_port' => 3306,
            'db_database' => 'colla',
            'db_username' => 'root',
            'db_password' => 'wrong',
        ])
            ->assertUnprocessable()
            ->assertExactJson(['message' => __('web::install.db_error_prefix') . 'Access denied']);
    }

    public function test_database_connection_check_is_blocked_after_installation(): void {
        User::factory()->admin()->create();

        $this->postJson(self::TEST_DATABASE_URL, ['db_connection' => 'sqlite'])->assertNotFound();
    }
}
