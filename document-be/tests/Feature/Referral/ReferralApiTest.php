<?php

namespace Tests\Feature\Referral;

use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\ReferralCreditLedger;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReferralApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_internal_user_can_list_referral_ledger(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Broker->value);

        ReferralCreditLedger::query()->create([
            'referrer_user_id' => $user->id,
            'source' => 'purchase',
            'idempotency_key' => 'test:k1',
            'base_amount_cents' => 10_000,
            'credit_amount_cents' => 2_500,
            'metadata' => ['x' => 1],
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/referral/ledger')
            ->assertOk()
            ->assertJsonPath('data.items.0.credit_amount_cents', 2500)
            ->assertJsonPath('data.items.0.base_amount_cents', 10_000);
    }

    public function test_platform_operator_cannot_list_referral_ledger(): void
    {
        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Op',
            'email' => 'op-'.uniqid('', true).'@test.local',
            'password' => bcrypt('secret'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole(UserRole::SystemOperator->value);
        Sanctum::actingAs($user->fresh());

        $this->getJson('/api/v1/referral/ledger')
            ->assertStatus(403);
    }
}
