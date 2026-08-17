<?php

namespace Tests\Feature\Users;

use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserTeamManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_team_member(): void
    {
        [$org, $admin] = $this->adminInOrganization();
        Sanctum::actingAs($admin);

        $this->postJson('/api/v1/users', [
            'name' => 'New Broker',
            'email' => 'new-broker@example.test',
            'phone' => '+61400999000',
            'password' => 'Secret!123',
            'password_confirmation' => 'Secret!123',
            'role' => UserRole::Broker->value,
        ])
            ->assertCreated()
            ->assertJsonPath('data.email', 'new-broker@example.test')
            ->assertJsonPath('data.organization.id', $org->uuid);
    }

    public function test_user_creation_is_blocked_when_team_member_limit_is_reached(): void
    {
        [$org, $admin] = $this->adminInOrganization();
        $org->forceFill(['team_member_limit' => 1])->save();
        Sanctum::actingAs($admin);

        $this->postJson('/api/v1/users', [
            'name' => 'Extra User',
            'email' => 'extra-user@example.test',
            'phone' => '+61400111000',
            'password' => 'Secret!123',
            'password_confirmation' => 'Secret!123',
            'role' => UserRole::Operations->value,
        ])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'team_member_limit_reached')
            ->assertJsonPath('error.details.max_members', 1)
            ->assertJsonPath('error.details.current_members', 1);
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

