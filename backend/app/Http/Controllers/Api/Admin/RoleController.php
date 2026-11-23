<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AdminUserService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class RoleController extends Controller {
    public function __construct(private readonly AdminUserService $adminUserService) {}

    /**
     * Display the available roles catalog.
     */
    public function index(): JsonResponse {
        Gate::authorize('viewAny', User::class);

        return response()->json(['data' => $this->adminUserService->listAvailableRoles()]);
    }
}
