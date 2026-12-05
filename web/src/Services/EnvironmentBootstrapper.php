<?php

namespace Web\Services;

use Web\Exceptions\EnvironmentBootstrapException;

class EnvironmentBootstrapper {
    /** @var array<string, array<string, mixed>> */
    private static array $messagesCache = [];

    /**
     * Ensure that backend/.env exists by bootstrapping it from .env.example on first web request.
     *
     * @throws EnvironmentBootstrapException When .env.example is missing or backend/.env cannot be written.
     */
    public static function ensureEnvironmentFile(string $backendPath, ?string $appUrl = null): bool {
        $envPath = $backendPath . DIRECTORY_SEPARATOR . '.env';
        if (file_exists($envPath)) return false;

        $examplePath = $backendPath . DIRECTORY_SEPARATOR . '.env.example';
        $content = is_file($examplePath) ? file_get_contents($examplePath) : false;
        if ($content === false) {
            throw new EnvironmentBootstrapException(self::message($backendPath, 'env_example_missing'));
        }

        $values = [
            'APP_ENV' => 'production',
            'APP_KEY' => 'base64:' . base64_encode(random_bytes(32)),
            'APP_DEBUG' => 'false',
        ];

        if ($appUrl !== null && $appUrl !== '') {
            $values['APP_URL'] = $appUrl;
        }

        return self::createExclusively($backendPath, $envPath, self::replaceValues($content, $values));
    }

    /**
     * Detect a safe application base URL (scheme + host[:port]) from PHP server variables.
     *
     * @param  array<string, mixed>  $server
     */
    public static function detectAppUrl(array $server): ?string {
        $rawHost = $server['HTTP_HOST'] ?? $server['SERVER_NAME'] ?? null;
        if (!is_string($rawHost)) return null;

        $host = trim($rawHost);
        if ($host === '' || preg_match('/^[a-zA-Z0-9.-]+(:\d+)?$/', $host) !== 1) return null;

        $isHttps = (!empty($server['HTTPS']) && strtolower((string) $server['HTTPS']) !== 'off')
            || strtolower((string) ($server['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https'
            || (int) ($server['SERVER_PORT'] ?? 0) === 443;

        $basePath = self::detectBasePath($server);

        return ($isHttps ? 'https' : 'http') . "://{$host}{$basePath}";
    }

    /**
     * Detect an optional subdirectory base path (e.g. "/colla") from SCRIPT_NAME and REQUEST_URI.
     *
     * @param  array<string, mixed>  $server
     */
    private static function detectBasePath(array $server): string {
        $scriptName = is_string($server['SCRIPT_NAME'] ?? null) ? str_replace('\\', '/', $server['SCRIPT_NAME']) : '';
        $dir = rtrim(dirname($scriptName), '/');
        if ($dir === '' || $dir === '.') return '';

        $requestUri = is_string($server['REQUEST_URI'] ?? null) ? $server['REQUEST_URI'] : '';
        if (str_ends_with($dir, '/public') && $requestUri !== '' && !str_starts_with($requestUri, $dir)) {
            $dir = substr($dir, 0, -strlen('/public'));
        }

        return preg_match('/^\/[a-zA-Z0-9._\/-]+$/', $dir) === 1 ? $dir : '';
    }

    /**
     * Replace or append environment key-value pairs in the given .env content.
     *
     * @param  array<string, string>  $values
     */
    public static function replaceValues(string $content, array $values): string {
        foreach ($values as $key => $value) {
            $formattedValue = str_contains($value, ' ') ? '"' . $value . '"' : $value;
            $pattern = "/^#?\s*{$key}=.*/m";

            if (preg_match($pattern, $content) === 1) {
                $content = (string) preg_replace_callback($pattern, static fn (): string => "{$key}={$formattedValue}", $content);
            } else {
                $content = rtrim($content) . PHP_EOL . "{$key}={$formattedValue}" . PHP_EOL;
            }
        }

        return $content;
    }

    /**
     * Create the .env file exclusively (atomic O_CREAT | O_EXCL) so concurrent requests never clobber it.
     */
    private static function createExclusively(string $backendPath, string $envPath, string $content): bool {
        $handle = @fopen($envPath, 'xb');
        if ($handle === false) {
            if (file_exists($envPath)) return false;

            throw new EnvironmentBootstrapException(self::message($backendPath, 'env_write_failed'));
        }

        $written = fwrite($handle, $content);
        fclose($handle);

        if ($written === false || $written < strlen($content)) {
            @unlink($envPath);

            throw new EnvironmentBootstrapException(self::message($backendPath, 'env_write_failed'));
        }

        @chmod($envPath, 0640);
        clearstatcache(true);

        return true;
    }

    /**
     * Read a pre-boot error message from backend/lang/ca/install.php.
     */
    private static function message(string $backendPath, string $key): string {
        $filePath = $backendPath . DIRECTORY_SEPARATOR . 'lang' . DIRECTORY_SEPARATOR . 'ca' . DIRECTORY_SEPARATOR . 'install.php';

        if (!isset(self::$messagesCache[$filePath])) {
            $loaded = is_file($filePath) ? require_once $filePath : [];
            self::$messagesCache[$filePath] = is_array($loaded) ? $loaded : [];
        }

        $messages = self::$messagesCache[$filePath];

        return isset($messages[$key]) && is_string($messages[$key]) ? $messages[$key] : "install.{$key}";
    }
}
