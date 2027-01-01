<?php

use App\Http\Controllers\Api\Admin\BrandingController as AdminBrandingController;
use App\Http\Controllers\Api\Admin\EventController as AdminEventController;
use App\Http\Controllers\Api\Admin\LocaleController as AdminLocaleController;
use App\Http\Controllers\Api\Admin\RoleController;
use App\Http\Controllers\Api\Admin\TrustedCollaController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BrandingController;
use App\Http\Controllers\Api\CollaLinkController;
use App\Http\Controllers\Api\EventAttendanceController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\GalleryController;
use App\Http\Controllers\Api\LocaleController;
use Illuminate\Support\Facades\Route;

// Public authentication, branding, and locale routes
Route::get('/branding', BrandingController::class);
Route::get('/locales', [LocaleController::class, 'index']);
Route::get('/locales/{locale}', [LocaleController::class, 'show']);
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:10,1');

// Server-to-server colla-links routes
Route::prefix('colla-links')->group(function () {
    Route::post('/handshake', [CollaLinkController::class, 'handshake'])->middleware('throttle:10,1');
    Route::get('/status', [CollaLinkController::class, 'status'])->middleware(['colla-link.signed', 'throttle:60,1']);
    Route::post('/events', [CollaLinkController::class, 'receiveEvent'])->middleware(['colla-link.signed', 'throttle:60,1']);
    Route::delete('/events', [CollaLinkController::class, 'deleteEvent'])->middleware(['colla-link.signed', 'throttle:60,1']);
    Route::delete('/unlink', [CollaLinkController::class, 'unlink'])->middleware(['colla-link.signed', 'throttle:30,1']);
});

// Authenticated routes
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'currentUser']);
    Route::put('/user', [AuthController::class, 'updateProfile']);
    Route::put('/user/password', [AuthController::class, 'updatePassword']);
    Route::post('/user/avatar', [AuthController::class, 'updateAvatar']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Events & attendance routes
    Route::get('/events', [EventController::class, 'index']);
    Route::get('/events/{event}', [EventController::class, 'show']);
    Route::put('/events/{event}/attendance', [EventAttendanceController::class, 'update']);

    // Gallery routes
    Route::get('/gallery', [GalleryController::class, 'index']);
    Route::post('/gallery', [GalleryController::class, 'store']);
    Route::delete('/gallery/{photo}', [GalleryController::class, 'destroy']);

    // Admin routes
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::put('/branding', [AdminBrandingController::class, 'update']);
        Route::put('/locale', [AdminLocaleController::class, 'update']);
        Route::post('/events', [AdminEventController::class, 'store']);
        Route::put('/events/{event}', [AdminEventController::class, 'update']);
        Route::delete('/events/{event}', [AdminEventController::class, 'destroy']);
        Route::get('/roles', [RoleController::class, 'index']);
        Route::get('/users', [UserController::class, 'index']);
        Route::post('/users', [UserController::class, 'store']);
        Route::put('/users/{user}', [UserController::class, 'update']);
        Route::post('/users/{user}/avatar', [UserController::class, 'updateAvatar']);
        Route::delete('/users/{id}', [UserController::class, 'destroy']);
        Route::get('/trusted-collas', [TrustedCollaController::class, 'index']);
        Route::put('/trusted-collas/settings', [TrustedCollaController::class, 'updateSettings']);
        Route::post('/trusted-collas/refresh', [TrustedCollaController::class, 'refresh']);
        Route::post('/trusted-collas/invitations', [TrustedCollaController::class, 'createInvitation']);
        Route::post('/trusted-collas/preview', [TrustedCollaController::class, 'preview']);
        Route::post('/trusted-collas/connect', [TrustedCollaController::class, 'connect']);
        Route::put('/trusted-collas/{trustedColla}', [TrustedCollaController::class, 'update']);
        Route::delete('/trusted-collas/{trustedColla}', [TrustedCollaController::class, 'destroy']);
    });
});

Route::get('/message', function () {
    return response()->json([
        'message' => 'Hola des del backend de la Colla Gegantera!',
        'timestamp' => now()->toIso8601String(),
    ]);
});
