<?php

namespace Tests\Feature\Auth;

use App\Domain\Enums\UserAccountStatus;
use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AcceptTenantAdminInvitationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_invited_admin_can_set_password_and_receive_session(): void
    {
        $org = Organization::factory()->create();

        $plain = 'plain-invite-token-'.str_repeat('a', 40);

        $user = User::factory()->inOrganization($org)->create([
            'email' => 'invitee-'.uniqid('', true).'@tenant.test',
            'password' => null,
            'account_status' => UserAccountStatus::Invited,
            'invitation_token_hash' => hash('sha256', $plain),
            'invitation_expires_at' => now()->addDay(),
        ]);
        $user->assignRole(UserRole::Admin->value);

        $this->postJson('/api/v1/auth/accept-invitation', [
            'token' => $plain,
            'password' => 'BrandNewPass8!',
            'password_confirmation' => 'BrandNewPass8!',
        ])
            ->assertOk()
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonStructure(['data' => ['token', 'user']]);

        $user->refresh();
        $this->assertSame(UserAccountStatus::Active, $user->account_status);
        $this->assertNull($user->invitation_token_hash);

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'BrandNewPass8!',
        ])->assertOk();
    }

    public function test_invalid_token_returns_422(): void
    {
        $this->postJson('/api/v1/auth/accept-invitation', [
            'token' => str_repeat('x', 40),
            'password' => 'BrandNewPass8!',
            'password_confirmation' => 'BrandNewPass8!',
        ])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'invalid_invitation');
    }
}
