<?php

namespace Web\Services;

use App\Enums\UserStatus;
use App\Models\Role;
use App\Models\User;
use App\Services\BrandingService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PDO;
use Throwable;
use Web\Exceptions\DatabaseConnectionException;

class InstallerService {
    private BrandingService $brandingService;

    public function __construct(?BrandingService $brandingService = null) {
        $this->brandingService = $brandingService ?? new BrandingService;
    }

    /**
     * Determine whether the application has completed initial installation.
     */
    public function isInstalled(): bool {
        try {
            $hasTables = Schema::hasTable('users') && Schema::hasTable('roles') && Schema::hasTable('role_user');

            return $hasTables && User::whereHas(
                'roles',
                fn ($q) => $q->whereIn('slug', ['admin', Role::ADMIN_SLUG])->orWhereIn('name', ['admin', Role::ADMIN_NAME]),
            )->exists();
        } catch (Throwable) {
            return false;
        }
    }

    /**
     * Verify database connectivity before persisting configuration or running migrations.
     *
     * @param  array<string, mixed>  $data
     */
    public function testDatabaseConnection(array $data): void {
        $connection = (string) $data['db_connection'];

        if ($connection === 'sqlite') {
            $sqliteDatabase = database_path('database.sqlite');
            $directory = dirname($sqliteDatabase);
            $writableDir = is_dir($directory) ? $directory : dirname($directory);

            if ((file_exists($sqliteDatabase) && !is_writable($sqliteDatabase)) || !is_writable($writableDir)) {
                throw new DatabaseConnectionException(__('web::install.sqlite_not_writable'));
            }

            return;
        }

        ['host' => $host, 'port' => $port, 'database' => $database, 'username' => $username, 'password' => $password] = $this->resolveServerDatabaseConfig($connection, $data);

        $dsn = $connection === 'pgsql'
            ? "pgsql:host={$host};port={$port};dbname={$database}"
            : "mysql:host={$host};port={$port};dbname={$database};charset=utf8mb4";

        $pdo = new PDO($dsn, $username, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_TIMEOUT => 5,
        ]);
        $pdo->query('SELECT 1');
    }

    /**
     * Configure the database, run migrations, and create the initial administrator user.
     *
     * @param  array<string, mixed>  $data
     */
    public function install(array $data, ?string $envPath = null): User {
        $connection = (string) $data['db_connection'];

        $envValues = $this->configureDatabase($connection, $data);

        Artisan::call('migrate', ['--force' => true, '--no-interaction' => true]);

        $adminRole = Role::firstOrCreate(
            ['slug' => Role::ADMIN_SLUG],
            ['name' => Role::ADMIN_NAME, 'type' => 'system'],
        );

        $admin = User::create([
            'name' => (string) $data['admin_name'],
            'surname' => (isset($data['admin_surname']) && $data['admin_surname'] !== '') ? (string) $data['admin_surname'] : null,
            'email' => (string) $data['admin_email'],
            'password' => (string) $data['admin_password'],
            'status' => UserStatus::Active,
        ]);

        $admin->roles()->syncWithoutDetaching([$adminRole->id]);

        $this->ensureStorageLink();

        $collaName = trim((string) ($data['colla_name'] ?? BrandingService::DEFAULT_COLLA_NAME));
        if ($collaName === '') $collaName = BrandingService::DEFAULT_COLLA_NAME;

        $primaryColor = (string) ($data['primary_color'] ?? BrandingService::DEFAULT_PRIMARY_COLOR);
        $collaLogo = ($data['colla_logo'] ?? null) instanceof UploadedFile ? $data['colla_logo'] : null;

        $savedBranding = $this->brandingService->saveBranding($collaName, $primaryColor, $collaLogo);
        $envValues['APP_NAME'] = $savedBranding['colla_name'];

        $appUrl = rtrim(trim((string) ($data['app_url'] ?? '')), '/');
        if ($appUrl !== '') {
            $envValues['APP_URL'] = $appUrl;
        }

        $envValues = array_merge($envValues, $this->configureMail($data));

        $targetEnvPath = $envPath ?? (app()->runningUnitTests() ? null : base_path('.env'));
        if ($targetEnvPath !== null && file_exists($targetEnvPath)) {
            $this->updateEnvironmentFile($targetEnvPath, $envValues);
        }

        return $admin;
    }

    /**
     * Apply database configuration at runtime and return the environment key-value pairs to persist.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, string>
     */
    protected function configureDatabase(string $connection, array $data): array {
        config(['database.default' => $connection]);

        if ($connection === 'sqlite') {
            $isInMemory = config('database.connections.sqlite.database') === ':memory:';
            $sqliteDatabase = database_path('database.sqlite');

            if (!$isInMemory) {
                config(['database.connections.sqlite.database' => $sqliteDatabase]);

                if (!file_exists($sqliteDatabase)) {
                    $directory = dirname($sqliteDatabase);
                    if (!is_dir($directory)) mkdir($directory, 0755, true);
                    touch($sqliteDatabase);
                }
            }

            $envValues = [
                'DB_CONNECTION' => 'sqlite',
                'DB_DATABASE' => $sqliteDatabase,
            ];
        } else {
            ['host' => $host, 'port' => $port, 'database' => $database, 'username' => $username, 'password' => $password] = $this->resolveServerDatabaseConfig($connection, $data, 'laravel', 'root');

            config([
                "database.connections.{$connection}.host" => $host,
                "database.connections.{$connection}.port" => $port,
                "database.connections.{$connection}.database" => $database,
                "database.connections.{$connection}.username" => $username,
                "database.connections.{$connection}.password" => $password,
            ]);

            $envValues = [
                'DB_CONNECTION' => $connection,
                'DB_HOST' => $host,
                'DB_PORT' => $port,
                'DB_DATABASE' => $database,
                'DB_USERNAME' => $username,
                'DB_PASSWORD' => $password,
            ];
        }

        $isInMemorySqlite = $connection === 'sqlite' && config('database.connections.sqlite.database') === ':memory:';

        if (!$isInMemorySqlite) {
            DB::purge($connection);
            DB::reconnect($connection);
        }

        return $envValues;
    }

    /**
     * Resolve server-based database connection parameters with sensible defaults.
     *
     * @param  array<string, mixed>  $data
     * @return array{host: string, port: string, database: string, username: string, password: string}
     */
    protected function resolveServerDatabaseConfig(string $connection, array $data, string $defaultDatabase = '', string $defaultUsername = ''): array {
        return [
            'host' => (string) ($data['db_host'] ?? '127.0.0.1'),
            'port' => (string) ($data['db_port'] ?? ($connection === 'pgsql' ? '5432' : '3306')),
            'database' => (string) ($data['db_database'] ?? $defaultDatabase),
            'username' => (string) ($data['db_username'] ?? $defaultUsername),
            'password' => (string) ($data['db_password'] ?? ''),
        ];
    }

    /**
     * Build mail environment values when optional SMTP configuration is selected.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, string>
     */
    protected function configureMail(array $data): array {
        $mailer = (string) ($data['mail_mailer'] ?? '');

        if ($mailer === 'sendmail') {
            $values = ['MAIL_MAILER' => 'sendmail'];
            $fromAddress = trim((string) ($data['mail_from_address'] ?? ''));

            if ($fromAddress === '') {
                $host = parse_url((string) ($data['app_url'] ?? ''), PHP_URL_HOST);
                if (is_string($host) && str_contains($host, '.') && filter_var($host, FILTER_VALIDATE_IP) === false) {
                    $fromAddress = "no-reply@{$host}";
                }
            }

            if ($fromAddress !== '') $values['MAIL_FROM_ADDRESS'] = $fromAddress;

            return $values;
        }

        if ($mailer !== 'smtp') return [];

        $scheme = trim((string) ($data['mail_scheme'] ?? ''));
        $username = trim((string) ($data['mail_username'] ?? ''));
        $password = (string) ($data['mail_password'] ?? '');

        return [
            'MAIL_MAILER' => 'smtp',
            'MAIL_HOST' => trim((string) ($data['mail_host'] ?? '')),
            'MAIL_PORT' => (string) ($data['mail_port'] ?? '587'),
            'MAIL_SCHEME' => $scheme !== '' ? $scheme : 'null',
            'MAIL_USERNAME' => $username !== '' ? $username : 'null',
            'MAIL_PASSWORD' => $password !== '' ? $password : 'null',
            'MAIL_FROM_ADDRESS' => trim((string) ($data['mail_from_address'] ?? '')),
        ];
    }

    /**
     * Update key-value pairs in the given environment file only when content changes.
     *
     * @param  array<string, string>  $values
     */
    public function updateEnvironmentFile(string $envPath, array $values): void {
        $originalContent = (string) file_get_contents($envPath);
        $content = EnvironmentBootstrapper::replaceValues($originalContent, $values);

        if ($content !== $originalContent) file_put_contents($envPath, $content);
    }

    /**
     * Create the public storage symbolic link if it does not already exist.
     */
    public function ensureStorageLink(): bool {
        $link = public_path('storage');
        if (file_exists($link)) return true;

        try {
            Artisan::call('storage:link');

            return true;
        } catch (Throwable) {
            return false;
        }
    }
}
