<?php

namespace Tests\Feature\Users;

use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class RolePermissionManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_view_role_permission_matrix(): void
    {
        [, $admin] = $this->adminInOrganization();
        Sanctum::actingAs($admin);

        $this->getJson('/api/v1/roles-permissions')
            ->assertOk()
            ->assertJsonPath('data.editable_roles.0', UserRole::Admin->value)
            ->assertJsonPath('data.editable_roles.1', UserRole::Broker->value)
            ->assertJsonPath('data.editable_roles.2', UserRole::Operations->value)
            ->assertJsonStructure([
                'data' => [
                    'permissions',
                    'roles' => [
                        'admin',
                        'broker',
                        'operations',
                    ],
                ],
            ]);
    }

    public function test_admin_can_update_role_permissions(): void
    {
        [, $admin] = $this->adminInOrganization();
        Sanctum::actingAs($admin);

        $payload = [
            'roles' => [
                'admin' => [
                    'users.view',
                    'users.manage',
                    'requests.view',
                    'requests.create',
                    'requests.update',
                    'requests.review',
                    'documents.view',
                    'documents.upload',
                    'documents.review',
                    'documents.delete',
                    'audit.view',
                ],
                'broker' => [
                    'users.view',
                    'requests.view',
                    'requests.update',
                    'documents.view',
                    'documents.review',
                ],
                'operations' => [
                    'users.view',
                    'requests.view',
                    'documents.view',
                ],
            ],
        ];

        $this->patchJson('/api/v1/roles-permissions', $payload)
            ->assertOk()
            ->assertJsonPath('data.roles.broker.0', 'users.view')
            ->assertJsonMissingPath('data.roles.broker.5');

        $brokerRole = Role::query()->where('name', UserRole::Broker->value)->firstOrFail();
        $this->assertTrue($brokerRole->hasPermissionTo('requests.update', 'sanctum'));
        $this->assertFalse($brokerRole->hasPermissionTo('requests.create', 'sanctum'));
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    private function adminInOrganization(): array
    {
        $org = Organization::factory()->create();
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        return [$org, $admin];
    }
}

