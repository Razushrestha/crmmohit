<?php

namespace Tests\Feature\Auth;

use App\Domain\Enums\UserRole;
use App\Domain\Enums\UserType;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class LoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_login_with_valid_credentials(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()
            ->inOrganization($org)
            ->create([
                'email' => 'admin@example.com',
                'password' => Hash::make('correct-password'),
                'user_type' => UserType::Internal->value,
            ]);

        $user->assignRole(UserRole::Admin->value);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@example.com',
            'password' => 'correct-password',
        ]);

        $response->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'token',
                    'token_type',
                    'user' => ['id', 'name', 'email', 'roles', 'organization'],
                ],
            ])
            ->assertJsonPath('data.user.email', 'admin@example.com');

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'auth.login.succeeded',
            'actor_user_id' => $user->id,
        ]);
    }

    public function test_login_fails_with_wrong_password(): void
    {
        $org = Organization::factory()->create();
        User::factory()
            ->inOrganization($org)
            ->create([
                'email' => 'admin@example.com',
                'password' => Hash::make('correct-password'),
            ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@example.com',
            'password' => 'wrong-password',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('error.code', 'unauthenticated');

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'auth.login.failed',
        ]);
    }

    public function test_login_fails_for_unknown_email(): void
    {
        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'ghost@example.com',
            'password' => 'anything',
        ]);

        $response->assertStatus(401);
        $this->assertSame(
            1,
            AuditLog::query()->where('action', 'auth.login.failed')->count(),
        );
    }

    public function test_login_requires_email_and_password(): void
    {
        $response = $this->postJson('/api/v1/auth/login', []);

        $response->assertStatus(422)
            ->assertJsonPath('error.code', 'validation_failed');
    }

    public function test_login_matches_correct_organization_when_email_is_reused_across_orgs(): void
    {
        $orgOne = Organization::factory()->create();
        $orgTwo = Organization::factory()->create();

        User::factory()
            ->inOrganization($orgOne)
            ->create([
                'email' => 'shared@example.com',
                'password' => Hash::make('alpha-pass'),
                'user_type' => UserType::Internal->value,
            ]);

        $userTwo = User::factory()
            ->inOrganization($orgTwo)
            ->create([
                'email' => 'shared@example.com',
                'password' => Hash::make('beta-pass'),
                'user_type' => UserType::Internal->value,
            ]);

        $userTwo->assignRole(UserRole::Broker->value);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'shared@example.com',
            'password' => 'beta-pass',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.user.email', 'shared@example.com')
            ->assertJsonPath('data.user.id', $userTwo->uuid);
    }
}
