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
        clearstatcache(true);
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

        $created = self::writeAtomically($backendPath, $envPath, self::replaceValues($content, $values));

        if ($created) {
            foreach ($values as $key => $value) {
                if (!empty($_ENV[$key])) continue;

                $_ENV[$key] = $value;
                $_SERVER[$key] = $value;
            }
        }

        return $created;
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
            $sanitized = str_replace(["\r", "\n"], '', $value);
            $formattedValue = preg_match('/[\s#"\'$]/', $sanitized) === 1
                ? '"' . addcslashes($sanitized, '\\"$') . '"'
                : $sanitized;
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
     * Atomically write .env via a temporary file so concurrent requests never read a partial or 0-byte file.
     */
    private static function writeAtomically(string $backendPath, string $envPath, string $content): bool {
        $tempPath = @tempnam($backendPath, '.env.tmp.');
        if ($tempPath === false || @file_put_contents($tempPath, $content, LOCK_EX) === false) {
            if (is_string($tempPath)) @unlink($tempPath);

            throw new EnvironmentBootstrapException(self::message($backendPath, 'env_write_failed'));
        }

        @chmod($tempPath, 0640);

        if (file_exists($envPath)) {
            @unlink($tempPath);

            return false;
        }

        if (!@rename($tempPath, $envPath)) {
            @unlink($tempPath);
            if (file_exists($envPath)) return false;

            throw new EnvironmentBootstrapException(self::message($backendPath, 'env_write_failed'));
        }

        clearstatcache(true);

        return true;
    }

    /**
     * Read a pre-boot error message from backend/lang/locales/ca.json (web.install section).
     */
    private static function message(string $backendPath, string $key): string {
        $filePath = $backendPath . DIRECTORY_SEPARATOR . 'lang' . DIRECTORY_SEPARATOR . 'locales' . DIRECTORY_SEPARATOR . 'ca.json';

        if (!isset(self::$messagesCache[$filePath])) {
            $raw = is_file($filePath) ? file_get_contents($filePath) : false;
            $decoded = is_string($raw) ? json_decode($raw, true) : null;
            $installMessages = is_array($decoded['web']['install'] ?? null) ? $decoded['web']['install'] : [];
            self::$messagesCache[$filePath] = $installMessages;
        }

        $messages = self::$messagesCache[$filePath];

        return isset($messages[$key]) && is_string($messages[$key]) ? $messages[$key] : "web::install.{$key}";
    }
}
