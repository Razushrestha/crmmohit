<?php

namespace Database\Seeders;

use App\Domain\Enums\AppPermission;
use App\Domain\Enums\UserRole;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolesAndPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permissions = AppPermission::values();

        foreach ($permissions as $name) {
            Permission::findOrCreate($name, 'sanctum');
        }

        $matrix = [
            UserRole::Admin->value => $permissions,
            UserRole::Broker->value => [
                AppPermission::UsersView->value,
                AppPermission::RequestsView->value,
                AppPermission::RequestsCreate->value,
                AppPermission::RequestsUpdate->value,
                AppPermission::RequestsReview->value,
                AppPermission::DocumentsView->value,
                AppPermission::DocumentsReview->value,
                AppPermission::AuditView->value,
                AppPermission::RecycleBinView->value,
            ],
            UserRole::Operations->value => [
                AppPermission::UsersView->value,
                AppPermission::RequestsView->value,
                AppPermission::RequestsUpdate->value,
                AppPermission::DocumentsView->value,
                AppPermission::AuditView->value,
            ],
            UserRole::PrimaryApplicant->value => [
                AppPermission::DocumentsUpload->value,
                AppPermission::DocumentsView->value,
            ],
            UserRole::SecondaryApplicant->value => [
                AppPermission::DocumentsUpload->value,
                AppPermission::DocumentsView->value,
            ],
            UserRole::SystemOperator->value => [
                AppPermission::PlatformTenantsRead->value,
                AppPermission::PlatformTenantsImpersonate->value,
                AppPermission::PlatformAuditView->value,
                AppPermission::PlatformOperatorsView->value,
                AppPermission::PlatformTenantsManage->value,
                AppPermission::PlatformOperatorsManage->value,
            ],
            UserRole::PlatformViewer->value => [
                AppPermission::PlatformTenantsRead->value,
            ],
            UserRole::PlatformAuditor->value => [
                AppPermission::PlatformTenantsRead->value,
                AppPermission::PlatformAuditView->value,
                AppPermission::PlatformOperatorsView->value,
            ],
        ];

        foreach ($matrix as $role => $rolePermissions) {
            $roleModel = Role::findOrCreate($role, 'sanctum');
            $roleModel->syncPermissions($rolePermissions);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
