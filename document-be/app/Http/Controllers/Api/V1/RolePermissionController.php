<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Enums\AppPermission;
use App\Domain\Enums\UserRole;
use App\Http\Controllers\Api\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionController
{
    use ApiResponse;

    /**
     * @var list<string>
     */
    private const EDITABLE_ROLES = [
        UserRole::Admin->value,
        UserRole::Broker->value,
        UserRole::Operations->value,
    ];

    /**
     * @var list<string>
     */
    private const TENANT_PERMISSION_KEYS = [
        AppPermission::OrganizationsView->value,
        AppPermission::OrganizationsManage->value,
        AppPermission::UsersView->value,
        AppPermission::UsersManage->value,
        AppPermission::RequestsView->value,
        AppPermission::RequestsCreate->value,
        AppPermission::RequestsUpdate->value,
        AppPermission::RequestsReview->value,
        AppPermission::DocumentsView->value,
        AppPermission::DocumentsUpload->value,
        AppPermission::DocumentsReview->value,
        AppPermission::DocumentsDelete->value,
        AppPermission::AuditView->value,
        AppPermission::RecycleBinView->value,
        AppPermission::RecycleBinPurge->value,
    ];

    public function index(Request $request): JsonResponse
    {
        $request->user()?->can(AppPermission::UsersView->value) ?: abort(403);

        return $this->success(data: $this->payload());
    }

    public function update(Request $request): JsonResponse
    {
        $request->user()?->can(AppPermission::UsersManage->value) ?: abort(403);

        $validated = $request->validate([
            'roles' => ['required', 'array'],
            'roles.*' => ['array'],
            'roles.*.*' => ['string', Rule::in(self::TENANT_PERMISSION_KEYS)],
        ]);

        foreach (self::EDITABLE_ROLES as $roleName) {
            $incoming = array_values(array_unique((array) ($validated['roles'][$roleName] ?? [])));
            if ($roleName === UserRole::Admin->value) {
                $mustKeep = [
                    AppPermission::UsersView->value,
                    AppPermission::UsersManage->value,
                ];
                foreach ($mustKeep as $permission) {
                    if (! in_array($permission, $incoming, true)) {
                        return $this->failure(
                            code: 'role_permissions.invalid_admin_matrix',
                            message: 'Admin role must keep users.view and users.manage.',
                            status: 422,
                        );
                    }
                }
            }

            $role = Role::query()
                ->where('name', $roleName)
                ->where('guard_name', 'sanctum')
                ->firstOrFail();

            $existing = $role->permissions->pluck('name')->values()->all();
            $preservedNonTenantPermissions = array_values(array_filter(
                $existing,
                static fn (string $permission): bool => ! in_array($permission, self::TENANT_PERMISSION_KEYS, true)
            ));

            $role->syncPermissions(array_values(array_unique([
                ...$preservedNonTenantPermissions,
                ...$incoming,
            ])));
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $this->success(data: $this->payload());
    }

    private function payload(): array
    {
        $roles = Role::query()
            ->whereIn('name', self::EDITABLE_ROLES)
            ->where('guard_name', 'sanctum')
            ->with('permissions:id,name,guard_name')
            ->get()
            ->keyBy('name');

        return [
            'editable_roles' => self::EDITABLE_ROLES,
            'permissions' => self::TENANT_PERMISSION_KEYS,
            'roles' => collect(self::EDITABLE_ROLES)->mapWithKeys(
                static function (string $roleName) use ($roles): array {
                    $role = $roles->get($roleName);
                    $tenantPermissions = $role
                        ? $role->permissions
                            ->pluck('name')
                            ->filter(
                                static fn (string $name): bool => in_array($name, self::TENANT_PERMISSION_KEYS, true)
                            )
                            ->values()
                            ->all()
                        : [];

                    return [$roleName => $tenantPermissions];
                }
            )->all(),
        ];
    }
}

