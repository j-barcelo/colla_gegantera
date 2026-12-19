<?php

use Illuminate\Support\Facades\Route;
use Web\Controllers\AppController;
use Web\Controllers\HomeController;
use Web\Controllers\InstallController;

Route::get('/', [HomeController::class, 'index'])->name('home');
Route::get('/install', [InstallController::class, 'index'])->name('install.index');
Route::post('/install', [InstallController::class, 'store'])->name('install.store');
Route::post('/install/test-database', [InstallController::class, 'testDatabase'])
    ->middleware('throttle:20,1')
    ->name('install.test-database');
Route::get('/app/{any?}', [AppController::class, 'index'])->where('any', '.*')->name('app');
