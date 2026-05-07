<?php

namespace Tests\Feature\Auth;

use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MeTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_fetch_profile(): void
    {
        $org = Organization::factory()->create(['name' => 'Acme Brokers']);
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Broker->value);

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('data.email', $user->email)
            ->assertJsonPath('data.organization.name', 'Acme Brokers')
            ->assertJsonPath('data.organization.ui.sidebar_variant', 'inset')
            ->assertJsonPath('data.roles.0', UserRole::Broker->value);
    }

    public function test_unauthenticated_request_is_rejected(): void
    {
        $this->getJson('/api/v1/me')
            ->assertStatus(401)
            ->assertJsonPath('error.code', 'unauthenticated');
    }

    public function test_user_can_logout_and_token_is_revoked(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Broker->value);

        $token = $user->createToken('test');

        $this->withHeader('Authorization', 'Bearer '.$token->plainTextToken)
            ->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('data.logged_out', true);

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $token->accessToken->id,
        ]);

        $this->withHeader('Authorization', 'Bearer '.$token->plainTextToken)
            ->getJson('/api/v1/me')
            ->assertStatus(401);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'auth.logout',
            'actor_user_id' => $user->id,
        ]);
    }
}
