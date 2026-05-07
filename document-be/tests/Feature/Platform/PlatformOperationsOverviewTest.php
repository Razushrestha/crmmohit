<?php

namespace Tests\Feature\Platform;

use App\Domain\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Models\DocumentMetadataExtraction;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class PlatformOperationsOverviewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_platform_operator_can_read_operations_overviews_and_update_config(): void
    {
        $org = Organization::factory()->create([
            'subscription_status' => 'active',
            'plan_monthly_price_cents' => 25000,
            'subscription_plan' => 'starter',
            'health_score' => 45,
        ]);

        $request = DocumentRequest::factory()->for($org, 'organization')->create([
            'due_at' => now()->subDay(),
            'completed_at' => null,
        ]);
        $document = Document::factory()->for($request, 'request')->create();
        $file = DocumentFile::query()->create([
            'uuid' => (string) Str::uuid(),
            'document_id' => $document->id,
            'uploaded_by_id' => null,
            'version' => 1,
            'is_active' => true,
            'filename' => 'sample.pdf',
            'storage_path' => 'orgs/sample.pdf',
            'storage_disk' => 'r2',
            'mime_type' => 'application/pdf',
            'uploaded_at' => now(),
            'size_bytes' => 1024,
            'virus_scan_status' => 'clean',
        ]);
        DocumentMetadataExtraction::query()->create([
            'organization_id' => $org->id,
            'document_id' => $document->id,
            'document_file_id' => $file->id,
            'status' => 'pending',
        ]);
        AuditLog::query()->create([
            'uuid' => (string) Str::uuid(),
            'organization_id' => $org->id,
            'actor_user_id' => null,
            'actor_type' => 'system',
            'actor_role' => null,
            'action' => 'portal.otp_failed',
            'entity_type' => 'request',
            'entity_id' => (string) $request->uuid,
            'before_state' => null,
            'after_state' => null,
            'metadata' => null,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'phpunit',
            'created_at' => now(),
        ]);

        Sanctum::actingAs($this->makeSystemOperator());

        $this->getJson('/api/v1/platform/subscriptions/overview')
            ->assertOk()
            ->assertJsonPath('data.total_mrr_cents', 25000);

        $this->getJson('/api/v1/platform/ocr/overview')
            ->assertOk()
            ->assertJsonPath('data.queue.pending', 1);

        $this->getJson('/api/v1/platform/support/overview')
            ->assertOk()
            ->assertJsonPath('data.overdue_requests', 1);

        $this->getJson('/api/v1/platform/growth/overview')
            ->assertOk()
            ->assertJsonStructure(['data' => ['adoption', 'vertical_profitability', 'churn_risk_tenants']]);

        $this->getJson('/api/v1/platform/compliance/overview')
            ->assertOk()
            ->assertJsonPath('data.auth_failures_last_24h', 0);

        $this->patchJson('/api/v1/platform/config', [
            'module_toggles' => ['ocr_ops' => true],
            'feature_flags' => ['predictive_churn' => true],
        ])->assertOk()
            ->assertJsonPath('data.module_toggles.ocr_ops', true)
            ->assertJsonPath('data.feature_flags.predictive_churn', true);

        $this->assertDatabaseHas('platform_settings', [
            'key' => 'module_toggles',
        ]);
        $this->assertDatabaseHas('platform_settings', [
            'key' => 'feature_flags',
        ]);
    }

    private function makeSystemOperator(): User
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Platform Ops Test',
            'email' => 'platform-ops-'.uniqid('', true).'@test.local',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole(UserRole::SystemOperator->value);

        return $user->fresh();
    }
}

