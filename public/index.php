<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;
use Web\Services\EnvironmentBootstrapper;

define('LARAVEL_START', microtime(true));

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = __DIR__ . '/../backend/storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require __DIR__ . '/../backend/vendor/autoload.php';

// Normalize SCRIPT_NAME when root .htaccess forwards subdirectory requests into public/
$scriptName = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? ''));
$requestUri = (string) ($_SERVER['REQUEST_URI'] ?? '');
$publicPrefix = str_ends_with($scriptName, '/public/index.php') ? substr($scriptName, 0, -strlen('/index.php')) : '';
if ($publicPrefix !== '' && !str_starts_with($requestUri, $publicPrefix)) {
    $normalizedScript = substr($publicPrefix, 0, -strlen('/public')) . '/index.php';
    $_SERVER['SCRIPT_NAME'] = $normalizedScript;
    $_SERVER['PHP_SELF'] = $normalizedScript;
}

// Auto-bootstrap backend/.env on first web request...
try {
    EnvironmentBootstrapper::ensureEnvironmentFile(
        __DIR__ . '/../backend',
        EnvironmentBootstrapper::detectAppUrl($_SERVER),
    );
} catch (Throwable $exception) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=UTF-8');
    echo $exception->getMessage();
    exit(1);
}

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once __DIR__ . '/../backend/bootstrap/app.php';

$app->handleRequest(Request::capture());
