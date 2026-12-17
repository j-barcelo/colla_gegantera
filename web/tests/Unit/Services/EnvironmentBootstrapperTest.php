<?php

namespace Web\Tests\Unit\Services;

use Tests\TestCase;
use Web\Exceptions\EnvironmentBootstrapException;
use Web\Services\EnvironmentBootstrapper;

class EnvironmentBootstrapperTest extends TestCase {
    private string $tempDir;

    protected function setUp(): void {
        parent::setUp();

        $this->tempDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'env_bootstrap_test_' . bin2hex(random_bytes(8));
        mkdir($this->tempDir, 0755, true);
    }

    protected function tearDown(): void {
        $this->removeDirectory($this->tempDir);

        parent::tearDown();
    }

    public function test_creates_env_file_with_generated_app_key_and_production_defaults(): void {
        file_put_contents(
            $this->tempDir . DIRECTORY_SEPARATOR . '.env.example',
            "APP_NAME=Laravel\nAPP_ENV=local\nAPP_KEY=\nAPP_DEBUG=true\nAPP_URL=http://localhost:8000\nDB_CONNECTION=sqlite\n",
        );

        $created = EnvironmentBootstrapper::ensureEnvironmentFile($this->tempDir, 'https://colla.example.cat');

        $this->assertTrue($created);

        $envPath = $this->tempDir . DIRECTORY_SEPARATOR . '.env';
        $this->assertFileExists($envPath);

        $content = (string) file_get_contents($envPath);

        $this->assertStringContainsString('APP_ENV=production', $content);
        $this->assertStringContainsString('APP_DEBUG=false', $content);
        $this->assertStringContainsString('APP_URL=https://colla.example.cat', $content);
        $this->assertStringContainsString('DB_CONNECTION=sqlite', $content);
        $this->assertMatchesRegularExpression('/^APP_KEY=base64:[A-Za-z0-9+\/=]{44}$/m', $content);
    }

    public function test_does_not_overwrite_existing_env_file(): void {
        $envPath = $this->tempDir . DIRECTORY_SEPARATOR . '.env';
        $originalContent = "APP_ENV=local\nAPP_KEY=base64:existingkey\n";

        file_put_contents($envPath, $originalContent);
        file_put_contents($this->tempDir . DIRECTORY_SEPARATOR . '.env.example', "APP_ENV=production\nAPP_KEY=\n");

        $created = EnvironmentBootstrapper::ensureEnvironmentFile($this->tempDir, 'https://colla.example.cat');

        $this->assertFalse($created);
        $this->assertSame($originalContent, file_get_contents($envPath));
    }

    public function test_throws_translated_error_when_env_example_is_missing(): void {
        $backendDir = $this->tempDir . DIRECTORY_SEPARATOR . 'backend';
        $langDir = $this->tempDir . DIRECTORY_SEPARATOR . 'web' . DIRECTORY_SEPARATOR . 'lang' . DIRECTORY_SEPARATOR . 'ca';
        mkdir($backendDir, 0755, true);
        mkdir($langDir, 0755, true);
        copy(base_path('../web/lang/ca/install.php'), $langDir . DIRECTORY_SEPARATOR . 'install.php');

        $this->expectException(EnvironmentBootstrapException::class);
        $this->expectExceptionMessage(__('web::install.env_example_missing'));

        EnvironmentBootstrapper::ensureEnvironmentFile($backendDir);
    }

    public function test_falls_back_to_translation_key_when_lang_file_is_absent(): void {
        $backendDir = $this->tempDir . DIRECTORY_SEPARATOR . 'backend';
        mkdir($backendDir, 0755, true);

        $this->expectException(EnvironmentBootstrapException::class);
        $this->expectExceptionMessage('web::install.env_example_missing');

        EnvironmentBootstrapper::ensureEnvironmentFile($backendDir);
    }

    public function test_detects_http_and_https_app_urls_from_server_vars(): void {
        $this->assertSame(
            'http://localhost:8080',
            EnvironmentBootstrapper::detectAppUrl(['HTTP_HOST' => 'localhost:8080']),
        );

        $this->assertSame(
            'https://gegants.cat',
            EnvironmentBootstrapper::detectAppUrl(['HTTP_HOST' => 'gegants.cat', 'HTTPS' => 'on']),
        );

        $this->assertSame(
            'https://gegants.cat',
            EnvironmentBootstrapper::detectAppUrl(['HTTP_HOST' => 'gegants.cat', 'HTTP_X_FORWARDED_PROTO' => 'https']),
        );

        $this->assertSame(
            'http://localhost/colla',
            EnvironmentBootstrapper::detectAppUrl([
                'HTTP_HOST' => 'localhost',
                'SCRIPT_NAME' => '/colla/public/index.php',
                'REQUEST_URI' => '/colla/install',
            ]),
        );

        $this->assertSame(
            'http://localhost/colla/public',
            EnvironmentBootstrapper::detectAppUrl([
                'HTTP_HOST' => 'localhost',
                'SCRIPT_NAME' => '/colla/public/index.php',
                'REQUEST_URI' => '/colla/public/install',
            ]),
        );
    }

    public function test_rejects_malformed_host_headers_when_detecting_app_url(): void {
        $this->assertNull(EnvironmentBootstrapper::detectAppUrl([]));
        $this->assertNull(EnvironmentBootstrapper::detectAppUrl(['HTTP_HOST' => "evil.com\nAPP_DEBUG=true"]));
        $this->assertNull(EnvironmentBootstrapper::detectAppUrl(['HTTP_HOST' => 'evil.com/path']));
    }

    public function test_replace_values_quotes_special_characters_and_strips_newlines(): void {
        $result = EnvironmentBootstrapper::replaceValues("MAIL_PASSWORD=null\n", [
            'MAIL_PASSWORD' => "p@ss#1\$2\"3\nAPP_DEBUG=true",
        ]);

        $this->assertSame("MAIL_PASSWORD=\"p@ss#1\\\$2\\\"3APP_DEBUG=true\"\n", $result);
    }

    private function removeDirectory(string $directory): void {
        if (!is_dir($directory)) return;

        $entries = scandir($directory);
        if ($entries === false) return;

        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') continue;

            $path = $directory . DIRECTORY_SEPARATOR . $entry;
            is_dir($path) ? $this->removeDirectory($path) : unlink($path);
        }

        rmdir($directory);
    }
}
