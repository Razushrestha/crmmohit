<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Actions\Platform\CreatePlatformOperatorUserAction;
use App\Actions\Platform\DeletePlatformOperatorUserAction;
use App\Actions\Platform\UpdatePlatformOperatorUserAction;
use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Platform\StorePlatformOperatorRequest;
use App\Http\Requests\Platform\UpdatePlatformOperatorRequest;
use App\Http\Resources\Platform\PlatformOperatorUserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * Platform staff directory and management.
 */
final class PlatformOperatorController
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformOperatorsView->value),
            403,
        );

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));

        $query = User::query()
            ->where('is_platform', true);

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $term = \Illuminate\Support\Str::limit($search, 200, '');
            $query->where(function ($q) use ($term): void {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like);
            });
        }

        $paginator = $query
            ->orderBy('name')
            ->paginate($perPage)
            ->withQueryString();

        $resource = [
            'items' => PlatformOperatorUserResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ];

        return $this->success(data: $resource);
    }

    public function show(Request $request, User $platformUser): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformOperatorsView->value),
            403,
        );
        abort_unless($platformUser->isPlatformOperator(), 404);

        return $this->success(new PlatformOperatorUserResource($platformUser));
    }

    public function store(StorePlatformOperatorRequest $request, CreatePlatformOperatorUserAction $action): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformOperatorsManage->value),
            403,
        );

        $data = $request->validated();
        $user = $action->execute($request->user(), [
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => $data['role'],
        ]);

        return $this->success(
            new PlatformOperatorUserResource($user),
            null,
            201,
        );
    }

    public function update(
        UpdatePlatformOperatorRequest $request,
        User $platformUser,
        UpdatePlatformOperatorUserAction $action,
    ): JsonResponse {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformOperatorsManage->value),
            403,
        );
        abort_unless($platformUser->isPlatformOperator(), 404);

        $data = $request->validated();
        if (array_key_exists('password', $data)
            && ($data['password'] === null || $data['password'] === '')) {
            unset($data['password']);
        }
        $user = $action->execute($request->user(), $platformUser, $data);

        return $this->success(new PlatformOperatorUserResource($user));
    }

    public function destroy(Request $request, User $platformUser, DeletePlatformOperatorUserAction $action): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformOperatorsManage->value),
            403,
        );
        abort_unless($platformUser->isPlatformOperator(), 404);

        try {
            $action->execute($request->user(), $platformUser);
        } catch (RuntimeException $e) {
            if ($e->getMessage() === 'cannot_delete_self') {
                return $this->failure('conflict', 'You cannot remove your own platform account in this way.', 409);
            }
            if ($e->getMessage() === 'not_platform_user') {
                return $this->failure('not_found', 'User not found.', 404);
            }
            throw $e;
        }

        return $this->success(['deleted' => true]);
    }
}
