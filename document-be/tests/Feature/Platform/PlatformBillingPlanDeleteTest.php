<?php

namespace Tests\Feature\Platform;

use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class PlatformBillingPlanDeleteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_delete_removes_plan_when_no_blocking_subscriptions_and_writes_audit(): void
    {
        $this->seedBillingPlans([
            [
                'id' => 'starter',
                'name' => 'Starter',
                'description' => null,
                'monthly_price_cents' => 3900,
                'max_users' => 5,
                'max_documents' => 100,
                'status' => 'active',
                'features' => [],
            ],
            [
                'id' => 'growth',
                'name' => 'Growth',
                'description' => null,
                'monthly_price_cents' => 19900,
                'max_users' => null,
                'max_documents' => null,
                'status' => 'active',
                'features' => [],
            ],
        ]);

        Organization::factory()->create([
            'subscription_status' => 'canceled',
            'subscription_plan' => 'starter',
        ]);

        Sanctum::actingAs($this->makeSystemOperator());

        $this->deleteJson('/api/v1/platform/subscription-plans/starter')
            ->assertOk()
            ->assertJsonPath('data.plans.0.id', 'growth');

        $this->assertDatabaseHas('audit_logs', [
            'action' => AuditAction::BillingPlanDeleted->value,
            'entity_type' => 'billing_plan',
            'entity_id' => 'starter',
        ]);
    }

    public function test_delete_returns_plan_in_use_when_active_subscription(): void
    {
        $this->seedBillingPlans([
            [
                'id' => 'starter',
                'name' => 'Starter',
                'description' => null,
                'monthly_price_cents' => 3900,
                'max_users' => 5,
                'max_documents' => 100,
                'status' => 'active',
                'features' => [],
            ],
        ]);

        Organization::factory()->create([
            'subscription_status' => 'active',
            'subscription_plan' => 'starter',
        ]);

        Sanctum::actingAs($this->makeSystemOperator());

        $this->deleteJson('/api/v1/platform/subscription-plans/starter')
            ->assertStatus(409)
            ->assertJsonPath('error.code', 'PLAN_IN_USE')
            ->assertJsonPath('error.details.active_subscriptions_count', 1);

        $this->assertDatabaseMissing('audit_logs', [
            'action' => AuditAction::BillingPlanDeleted->value,
            'entity_id' => 'starter',
        ]);
    }

    public function test_usage_endpoint_reports_blocking_trialing_subscriptions(): void
    {
        $this->seedBillingPlans([
            [
                'id' => 'pro',
                'name' => 'Pro',
                'description' => null,
                'monthly_price_cents' => 9900,
                'max_users' => 10,
                'max_documents' => 500,
                'status' => 'active',
                'features' => [],
            ],
        ]);

        Organization::factory()->create([
            'subscription_status' => 'trialing',
            'subscription_plan' => 'pro',
            'trial_ends_at' => now()->addDays(7),
        ]);

        Sanctum::actingAs($this->makeSystemOperator());

        $this->getJson('/api/v1/platform/subscription-plans/pro/subscription-usage')
            ->assertOk()
            ->assertJsonPath('data.can_delete', false)
            ->assertJsonPath('data.blocking_subscription_count', 1);
    }

    public function test_archive_sets_status_and_logs_audit(): void
    {
        $this->seedBillingPlans([
            [
                'id' => 'starter',
                'name' => 'Starter',
                'description' => null,
                'monthly_price_cents' => 3900,
                'max_users' => 5,
                'max_documents' => 100,
                'status' => 'active',
                'features' => [],
            ],
        ]);

        Organization::factory()->create([
            'subscription_status' => 'active',
            'subscription_plan' => 'starter',
        ]);

        Sanctum::actingAs($this->makeSystemOperator());

        $this->postJson('/api/v1/platform/subscription-plans/starter/archive')
            ->assertOk()
            ->assertJsonPath('data.plans.0.status', 'archived');

        $this->assertDatabaseHas('audit_logs', [
            'action' => AuditAction::BillingPlanArchived->value,
            'entity_type' => 'billing_plan',
            'entity_id' => 'starter',
        ]);
    }

    /**
     * @param  list<array<string, mixed>>  $plans
     */
    private function seedBillingPlans(array $plans): void
    {
        PlatformSetting::query()->create([
            'key' => 'billing_plans',
            'value' => $plans,
        ]);
    }

    private function makeSystemOperator(): User
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Platform Ops Plan Test',
            'email' => 'platform-plan-'.uniqid('', true).'@test.local',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole(UserRole::SystemOperator->value);

        return $user->fresh();
    }
}
