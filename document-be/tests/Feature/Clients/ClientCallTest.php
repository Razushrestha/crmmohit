<?php

namespace Tests\Feature\Clients;

use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClientCallTest extends TestCase
{
    use RefreshDatabase;

    public function test_broker_can_attempt_client_call(): void
    {
        $broker = $this->userWithRole(UserRole::Broker);
        Sanctum::actingAs($broker);

        $this->postJson('/api/v1/clients/call', [
            'phone' => '+61400000000',
            'name' => 'Jane Citizen',
        ])->assertStatus(422)->assertJsonPath('error.code', 'call.unavailable');
    }

    public function test_user_without_requests_update_permission_cannot_place_call(): void
    {
        $applicant = $this->userWithRole(UserRole::PrimaryApplicant);
        Sanctum::actingAs($applicant);

        $this->postJson('/api/v1/clients/call', [
            'phone' => '+61400000000',
            'name' => 'Jane Citizen',
        ])->assertForbidden();
    }

    public function test_call_rejects_non_e164_phone_number(): void
    {
        $broker = $this->userWithRole(UserRole::Broker);
        Sanctum::actingAs($broker);

        $this->postJson('/api/v1/clients/call', [
            'phone' => '0400-000-000',
            'name' => 'Jane Citizen',
        ])->assertStatus(422);
    }

    private function userWithRole(UserRole $role): User
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole($role->value);

        return $user;
    }
}
