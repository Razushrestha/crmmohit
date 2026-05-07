<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Users\CreateTenantUser;
use App\Actions\Users\DeleteTenantUser;
use App\Actions\Users\TeamMemberLimitReachedException;
use App\Actions\Users\UpdateTenantUser;
use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Users\StoreUserRequest;
use App\Http\Requests\Api\Users\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class UserController
{
    use ApiResponse;

    public function __construct(
        private readonly CreateTenantUser $createAction,
        private readonly UpdateTenantUser $updateAction,
        private readonly DeleteTenantUser $deleteAction,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $request->user()?->can(AppPermission::UsersView->value) ?: abort(403);

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 25)));
        $query = User::query()->where('is_platform', false)->with('roles');

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $like = '%'.addcslashes($search, '%_\\').'%';
            $query->where(function ($q) use ($like): void {
                $q->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('phone', 'like', $like);
            });
        }

        $paginator = $query->orderBy('name')->paginate($perPage)->withQueryString();

        return $this->success([
            'items' => UserResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
            ],
        ]);
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $request->user()?->can(AppPermission::UsersManage->value) ?: abort(403);

        try {
            $user = $this->createAction->execute($request->user(), $request->validated());
        } catch (TeamMemberLimitReachedException $e) {
            return $this->failure(
                code: 'team_member_limit_reached',
                message: "Your current plan allows {$e->limit()} team member(s). Upgrade your subscription to add more.",
                status: 422,
                details: [
                    'max_members' => $e->limit(),
                    'current_members' => $e->currentMembers(),
                ],
            );
        }
        $user->load(['organization', 'roles']);

        return $this->success(new UserResource($user), null, 201);
    }

    public function update(UpdateUserRequest $request, User $member): JsonResponse
    {
        $request->user()?->can(AppPermission::UsersManage->value) ?: abort(403);

        abort_if($member->is_platform, 404);
        $user = $this->updateAction->execute($request->user(), $member, $request->validated());
        $user->load(['organization', 'roles']);

        return $this->success(new UserResource($user));
    }

    public function destroy(Request $request, User $member): JsonResponse
    {
        $request->user()?->can(AppPermission::UsersManage->value) ?: abort(403);

        abort_if($member->is_platform, 404);
        try {
            $this->deleteAction->execute($request->user(), $member);
        } catch (RuntimeException $e) {
            if ($e->getMessage() === 'cannot_delete_self') {
                return $this->failure('conflict', 'You cannot delete your own account.', 409);
            }
            throw $e;
        }

        return $this->success(['deleted' => true]);
    }
}
