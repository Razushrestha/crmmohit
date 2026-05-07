<?php

namespace Tests\Feature\Auth;

use App\Domain\Enums\UserRole;
use App\Domain\Enums\UserType;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LocalDemoPlatformLoginRepairTest extends TestCase
{
    use RefreshDatabase;

    public function test_ensure_local_demo_restores_soft_deleted_platform_operator_for_login(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);

        $user = User::withoutGlobalScope('organization')->create([
            'email' => 'platform@smartdocs.local',
            'organization_id' => null,
            'name' => 'Platform Operator',
            'password' => 'Platform!12345',
            'user_type' => UserType::Internal->value,
            'is_platform' => true,
            'email_verified_at' => now(),
        ]);
        $user->assignRole(UserRole::SystemOperator->value);
        $user->delete();

        $this->artisan('smartdocs:ensure-local-demo')->assertSuccessful();

        $this->postJson('/api/v1/auth/login', [
            'email' => 'platform@smartdocs.local',
            'password' => 'Platform!12345',
        ])
            ->assertOk()
            ->assertJsonPath('data.user.email', 'platform@smartdocs.local');
    }
}
