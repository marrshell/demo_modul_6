<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\MediaController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// TODO 1: Daftarkan endpoint register dan login JWT yang dapat diakses publik.
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

Route::get('/media', [MediaController::class, 'index']);
Route::get('/media/{media}', [MediaController::class, 'show']);

// TODO 2: Pisahkan route terlindungi dan wajibkan autentikasi dengan auth:api.
Route::middleware(['jwt.refresh', 'auth:api'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::get('/user', fn (Request $request) => $request->user());

    Route::get('/users/{user}/media', [MediaController::class, 'userMedia']);
    Route::post('/users/{user}/media/{media}', [MediaController::class, 'attachMedia']);
    Route::delete('/users/{user}/media/{media}', [MediaController::class, 'detachMedia']);
});

// TODO 4: Seluruh CRUD Creator Studio wajib memakai JWT dan role creator.
Route::middleware(['jwt.refresh', 'auth:api', 'role:creator'])->group(function () {
    Route::post('/media', [MediaController::class, 'store']);
    Route::match(['put', 'patch'], '/media/{media}', [MediaController::class, 'update']);
    Route::delete('/media/{media}', [MediaController::class, 'destroy']);

    Route::apiResource('/creator/media', MediaController::class);
});
