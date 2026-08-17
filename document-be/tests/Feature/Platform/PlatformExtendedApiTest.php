<?php

namespace Tests\Feature\Platform;

use App\Domain\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class PlatformExtendedApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_system_operator_can_list_audit_logs(): void
    {
        $org = Organization::factory()->create();
        $log = AuditLog::query()->create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'organization_id' => $org->id,
            'action' => 'test.action',
        ]);

        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $response = $this->getJson('/api/v1/platform/audit-logs?per_page=10');
        $response->assertOk()
            ->assertJsonPath('data.meta.total', 1);
        $this->assertSame($log->uuid, $response->json('data.items.0.id'));
    }

    public function test_platform_viewer_cannot_list_audit_logs(): void
    {
        AuditLog::query()->create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'action' => 'x',
        ]);

        $viewer = $this->makePlatformUserWithRole(UserRole::PlatformViewer);
        Sanctum::actingAs($viewer);

        $this->getJson('/api/v1/platform/audit-logs')
            ->assertStatus(403);
    }

    public function test_platform_auditor_can_list_audit_logs_and_operator_users(): void
    {
        $aud = $this->makePlatformUserWithRole(UserRole::PlatformAuditor);
        Sanctum::actingAs($aud);

        $this->getJson('/api/v1/platform/audit-logs')->assertOk();
        $this->getJson('/api/v1/platform/operator-users')->assertOk();
    }

    public function test_broker_cannot_list_operator_users(): void
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/platform/operator-users')->assertStatus(403);
    }

    public function test_platform_viewer_cannot_list_operator_users(): void
    {
        $viewer = $this->makePlatformUserWithRole(UserRole::PlatformViewer);
        Sanctum::actingAs($viewer);

        $this->getJson('/api/v1/platform/operator-users')->assertStatus(403);
    }

    public function test_organization_list_respects_search_query(): void
    {
        $alpha = Organization::factory()->create(['name' => 'Zebra Co', 'slug' => 'zebra-'.uniqid('', true)]);
        Organization::factory()->create(['name' => 'Other', 'slug' => 'other-'.uniqid('', true)]);

        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $res = $this->getJson('/api/v1/platform/organizations?per_page=20&q=Zebra');
        $res->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->assertSame($alpha->uuid, $res->json('data.items.0.id'));
    }

    public function test_audit_list_filters_by_action_and_organization(): void
    {
        $orgA = Organization::factory()->create();
        $orgB = Organization::factory()->create();
        $keep = AuditLog::query()->create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'organization_id' => $orgA->id,
            'action' => 'keep.me',
        ]);
        AuditLog::query()->create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'organization_id' => $orgB->id,
            'action' => 'other.action',
        ]);

        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $r1 = $this->getJson('/api/v1/platform/audit-logs?action=keep.me');
        $r1->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->assertSame($keep->uuid, $r1->json('data.items.0.id'));

        $r2 = $this->getJson('/api/v1/platform/audit-logs?organization='.$orgA->uuid);
        $r2->assertOk()->assertJsonPath('data.meta.total', 1);
    }

    public function test_audit_list_supports_severity_filter_and_csv_export(): void
    {
        $org = Organization::factory()->create();
        AuditLog::query()->create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'organization_id' => $org->id,
            'action' => 'auth.login.failed',
        ]);
        AuditLog::query()->create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'organization_id' => $org->id,
            'action' => 'organization.created',
        ]);

        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $warning = $this->getJson('/api/v1/platform/audit-logs?severity=warning');
        $warning->assertOk()->assertJsonPath('data.meta.total', 1);
        $warning->assertJsonPath('data.items.0.severity', 'warning');

        $csv = $this->get('/api/v1/platform/audit-logs?severity=warning&format=csv');
        $csv->assertOk();
        $csv->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $this->assertStringContainsString('auth.login.failed', $csv->streamedContent());
    }

    public function test_operator_list_respects_search_query(): void
    {
        $a = $this->makePlatformUserWithRole(UserRole::SystemOperator);
        $a->update(['name' => 'Zara Operator', 'email' => 'zara-'.uniqid('', true).'@p.local']);

        $op2 = $this->makeSystemOperator();
        Sanctum::actingAs($op2);

        $res = $this->getJson('/api/v1/platform/operator-users?q=Zara');
        $res->assertOk();
        $this->assertGreaterThanOrEqual(1, $res->json('data.meta.total'));
        $emails = collect($res->json('data.items'))->pluck('email')->all();
        $this->assertContains($a->email, $emails);
    }

    private function makeSystemOperator(): User
    {
        return $this->makePlatformUserWithRole(UserRole::SystemOperator);
    }

    private function makePlatformUserWithRole(UserRole $role): User
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Platform Test',
            'email' => 'platform-test-'.uniqid('', true).'@test.local',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole($role->value);

        return $user->fresh();
    }
}
