<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Admin\StoreUserRequest;
use App\Http\Requests\Api\Admin\UpdateUserRequest;
use App\Http\Requests\Api\UpdateAvatarRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AdminUserService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class UserController extends Controller {
    public function __construct(private readonly AdminUserService $adminUserService) {}

    /**
     * Display a listing of registered and pending users.
     */
    public function index(): JsonResponse {
        Gate::authorize('viewAny', User::class);

        $users = $this->adminUserService->listUsers();

        return response()->json(['data' => UserResource::collection($users)->resolve()]);
    }

    /**
     * Invite a new user by creating a pending user record.
     */
    public function store(StoreUserRequest $request): JsonResponse {
        $user = $this->adminUserService->inviteUser($request->validated());

        return response()->json([
            'message' => __('admin.email_authorized'),
            'data' => (new UserResource($user))->resolve(),
        ], 201);
    }

    /**
     * Update a user's details and role.
     */
    public function update(UpdateUserRequest $request, User $user): JsonResponse {
        $updated = $this->adminUserService->updateUser($request->user(), $user, $request->validated());

        return response()->json([
            'message' => __('admin.user_updated'),
            'data' => (new UserResource($updated))->resolve(),
        ]);
    }

    /**
     * Update a user's avatar image.
     */
    public function updateAvatar(UpdateAvatarRequest $request, User $user): JsonResponse {
        Gate::authorize('update', $user);

        $updated = $this->adminUserService->updateAvatar($user, $request->file('avatar'));

        return response()->json([
            'message' => __('admin.user_updated'),
            'data' => (new UserResource($updated))->resolve(),
        ]);
    }

    /**
     * Remove a pending user invitation or delete a user.
     */
    public function destroy(Request $request, string $id): JsonResponse {
        $isPending = $this->adminUserService->deleteUser($request->user(), $id);

        return response()->json([
            'message' => $isPending ? __('admin.invitation_deleted') : __('admin.user_deleted'),
        ]);
    }
}
