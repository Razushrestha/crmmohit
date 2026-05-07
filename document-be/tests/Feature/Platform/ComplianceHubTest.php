<?php

namespace Tests\Feature\Platform;

use App\Domain\Enums\UserRole;
use App\Models\ComplianceAlert;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class ComplianceHubTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_compliance_overview_includes_open_alert_counts_and_trend(): void
    {
        Sanctum::actingAs($this->makeSystemOperator());

        Organization::factory()->create();

        ComplianceAlert::query()->create([
            'severity' => ComplianceAlert::SEVERITY_HIGH,
            'status' => ComplianceAlert::STATUS_OPEN,
            'title' => 'Test alert',
            'rule_code' => 'manual',
        ]);

        $response = $this->getJson('/api/v1/platform/compliance/overview')->assertOk();

        $response->assertJsonPath('data.open_alert_counts_by_severity.high', 1);
        $response->assertJsonStructure([
            'data' => [
                'severity_trend_days_14',
                'open_alert_counts_by_severity' => ['critical', 'high', 'medium', 'low'],
            ],
        ]);
    }

    public function test_platform_auditor_can_list_alerts_but_cannot_create(): void
    {
        Sanctum::actingAs($this->makePlatformAuditor());

        $this->getJson('/api/v1/platform/compliance/alerts')->assertOk();

        $this->postJson('/api/v1/platform/compliance/alerts', [
            'title' => 'Should fail',
            'severity' => ComplianceAlert::SEVERITY_LOW,
        ])->assertForbidden();
    }

    public function test_system_operator_can_create_update_alert_and_add_note(): void
    {
        Sanctum::actingAs($this->makeSystemOperator());

        $org = Organization::factory()->create();

        $create = $this->postJson('/api/v1/platform/compliance/alerts', [
            'title' => 'Manual review',
            'severity' => ComplianceAlert::SEVERITY_MEDIUM,
            'organization_uuid' => $org->uuid,
            'description' => 'Investigate unusual downloads.',
        ])->assertOk()->json('data');

        $this->assertSame('Manual review', $create['title']);

        $alertId = $create['id'];

        $this->patchJson('/api/v1/platform/compliance/alerts/'.$alertId, [
            'status' => ComplianceAlert::STATUS_INVESTIGATING,
        ])->assertOk()
            ->assertJsonPath('data.status', ComplianceAlert::STATUS_INVESTIGATING);

        $this->postJson('/api/v1/platform/compliance/alerts/'.$alertId.'/notes', [
            'body' => 'Escalated to security.',
        ])->assertOk()
            ->assertJsonPath('data.body', 'Escalated to security.');
    }

    private function makeSystemOperator(): User
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Platform Ops Compliance',
            'email' => 'platform-compliance-'.uniqid('', true).'@test.local',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole(UserRole::SystemOperator->value);

        return $user;
    }

    private function makePlatformAuditor(): User
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Platform Auditor Compliance',
            'email' => 'platform-auditor-'.uniqid('', true).'@test.local',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole(UserRole::PlatformAuditor->value);

        return $user;
    }
}
