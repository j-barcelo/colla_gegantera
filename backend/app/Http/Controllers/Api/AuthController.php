<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ForgotPasswordRequest;
use App\Http\Requests\Api\LoginRequest;
use App\Http\Requests\Api\RegisterRequest;
use App\Http\Requests\Api\ResetPasswordRequest;
use App\Http\Requests\Api\UpdateAvatarRequest;
use App\Http\Requests\Api\UpdatePasswordRequest;
use App\Http\Requests\Api\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use App\Services\AvatarService;
use App\Services\PasswordResetService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller {
    /**
     * Register a new user from a pending invitation.
     */
    public function register(RegisterRequest $request): JsonResponse {
        $validated = $request->validated();

        $user = User::where('email', $validated['email'])->where('status', UserStatus::Pending)->firstOrFail();

        $user->update([
            'name' => $validated['name'],
            'surname' => $validated['surname'],
            'password' => $validated['password'],
            'status' => UserStatus::Active,
            'email_verified_at' => now(),
        ]);

        if ($user->roles()->count() === 0) {
            $defaultRole = Role::firstOrCreate(
                ['slug' => 'portadors'],
                ['name' => Role::DEFAULT_MEMBER_ROLE, 'type' => 'colla'],
            );
            $user->roles()->syncWithoutDetaching([$defaultRole->id]);
        }

        return $this->tokenResponse($user, $validated['device_name'] ?? null, 201);
    }

    /**
     * Authenticate a user and create a token.
     *
     * @throws ValidationException
     */
    public function login(LoginRequest $request): JsonResponse {
        $validated = $request->validated();

        $user = User::where('email', $validated['email'])->first();

        if (!$user || !Hash::check($validated['password'], $user->password) || $user->status !== UserStatus::Active) {
            throw ValidationException::withMessages(['email' => [__('auth.failed')]]);
        }

        return $this->tokenResponse($user, $validated['device_name'] ?? null);
    }

    /**
     * Send a 6-digit password reset code to an active user's email.
     */
    public function forgotPassword(ForgotPasswordRequest $request, PasswordResetService $passwordResetService): JsonResponse {
        $passwordResetService->sendCode($request->validated()['email']);

        return response()->json(['message' => __('auth.reset_code_sent')]);
    }

    /**
     * Reset a user's password using a valid 6-digit verification code.
     *
     * @throws ValidationException
     */
    public function resetPassword(ResetPasswordRequest $request, PasswordResetService $passwordResetService): JsonResponse {
        $validated = $request->validated();

        $wasReset = $passwordResetService->resetPassword(
            $validated['email'],
            $validated['code'],
            $validated['password'],
        );

        if (!$wasReset) throw ValidationException::withMessages(['code' => [__('auth.reset_code_invalid')]]);

        return response()->json(['message' => __('auth.password_updated')]);
    }

    /**
     * Build a standardized authentication token JSON response.
     */
    private function tokenResponse(User $user, ?string $deviceName, int $status = 200): JsonResponse {
        $token = $user->createToken($deviceName ?? 'auth-token')->plainTextToken;

        return response()->json([
            'user' => new UserResource($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], $status);
    }

    /**
     * Log out the authenticated user by revoking the current token.
     */
    public function logout(Request $request): JsonResponse {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => __('auth.logged_out')]);
    }

    /**
     * Return the authenticated user profile.
     */
    public function currentUser(Request $request): JsonResponse {
        return response()->json(['user' => new UserResource($request->user())]);
    }

    /**
     * Update the authenticated user profile.
     */
    public function updateProfile(UpdateProfileRequest $request): JsonResponse {
        $user = $request->user();
        $user->update($request->validated());

        return response()->json(['user' => new UserResource($user->fresh())]);
    }

    /**
     * Update the authenticated user password.
     */
    public function updatePassword(UpdatePasswordRequest $request): JsonResponse {
        $request->user()->update(['password' => $request->validated()['password']]);

        return response()->json(['message' => __('auth.password_updated')]);
    }

    /**
     * Update the authenticated user avatar image.
     */
    public function updateAvatar(UpdateAvatarRequest $request, AvatarService $avatarService): JsonResponse {
        $updated = $avatarService->replaceAvatar($request->user(), $request->file('avatar'));

        return response()->json(['user' => new UserResource($updated)]);
    }
}
