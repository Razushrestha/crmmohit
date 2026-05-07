<?php

namespace Tests\Feature\Platform;

use App\Domain\Enums\UserRole;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Models\DocumentMetadataExtraction;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\PlatformIndustry;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class PlatformDashboardOverviewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_platform_dashboard_overview_returns_kpis_and_trends(): void
    {
        foreach (
            [
                ['key' => 'mortgage_finance', 'label' => 'Mortgage', 'position' => 0],
                ['key' => 'legal_conveyancing', 'label' => 'Legal conveyancing', 'position' => 1],
                ['key' => 'other', 'label' => 'Other', 'position' => 2],
            ] as $row
        ) {
            PlatformIndustry::query()->create([
                'key' => $row['key'],
                'label' => $row['label'],
                'position' => $row['position'],
                'is_active' => true,
            ]);
        }

        $activeOrg = Organization::factory()->create([
            'subscription_status' => 'active',
            'subscription_plan' => 'growth',
            'plan_monthly_price_cents' => 49900,
            'subscribed_at' => now()->subDays(10),
            'business_type' => 'mortgage_finance',
            'health_score' => 83,
        ]);
        Organization::factory()->create([
            'subscription_status' => 'trialing',
            'subscription_plan' => 'starter',
            'plan_monthly_price_cents' => 19900,
            'trial_ends_at' => now()->addDays(5),
            'business_type' => 'legal_conveyancing',
            'health_score' => 66,
        ]);
        Organization::factory()->create([
            'subscription_status' => 'canceled',
            'subscription_canceled_at' => now()->subDays(4),
            'business_type' => 'other',
        ]);

        $request = DocumentRequest::factory()->for($activeOrg, 'organization')->create([
            'created_at' => now(),
            'updated_at' => now(),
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
            'organization_id' => $activeOrg->id,
            'document_id' => $document->id,
            'document_file_id' => $file->id,
            'status' => 'completed',
            'processed_at' => now(),
        ]);
        DocumentMetadataExtraction::query()->create([
            'organization_id' => $activeOrg->id,
            'document_id' => $document->id,
            'document_file_id' => $file->id,
            'status' => 'failed',
            'processed_at' => now(),
        ]);
        DocumentMetadataExtraction::query()->create([
            'organization_id' => $activeOrg->id,
            'document_id' => $document->id,
            'document_file_id' => $file->id,
            'status' => 'pending',
        ]);

        Sanctum::actingAs($this->makeSystemOperator());

        $this->assertDatabaseCount('platform_industries', 3);

        $expectedActive = Organization::query()
            ->whereIn('subscription_status', ['active', 'trialing'])
            ->count();
        $expectedTrials = Organization::query()
            ->where('subscription_status', 'trialing')
            ->where(function ($q): void {
                $q->whereNull('trial_ends_at')
                    ->orWhere('trial_ends_at', '>=', now());
            })
            ->count();
        $expectedChurned = Organization::query()
            ->where('subscription_status', 'canceled')
            ->whereNotNull('subscription_canceled_at')
            ->where('subscription_canceled_at', '>=', now()->subDays(30))
            ->count();

        $this->getJson('/api/v1/platform/dashboard/overview')
            ->assertOk()
            ->assertJsonPath('data.kpis.active_tenants', $expectedActive)
            ->assertJsonPath('data.kpis.trial_tenants', $expectedTrials)
            ->assertJsonPath('data.kpis.churned_last_30_days', $expectedChurned)
            ->assertJsonPath('data.kpis.ocr_success_today', 1)
            ->assertJsonPath('data.kpis.ocr_failed_today', 1)
            ->assertJsonPath('data.kpis.ocr_queue_backlog', 1)
            ->assertJsonPath('data.kpis.storage_utilization_bytes', 1024)
            ->assertJsonPath('data.kpis.mrr_cents', 69800)
            ->assertJsonPath('data.kpis.arr_cents', 837600)
            ->assertJson(fn ($json) => $json
                ->whereType('data.industry_segmentation', 'array')
                ->whereType('data.trends', 'array')
                ->whereType('data.revenue_series', 'array')
                ->whereType('data.document_volume_series', 'array')
                ->whereType('data.cohorts', 'array')
                ->whereType('data.churn_risks', 'array')
                ->whereType('data.activity_feed', 'array')
                ->whereType('data.anomaly_alerts', 'array')
                ->etc());
    }

    private function makeSystemOperator(): User
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Platform Test',
            'email' => 'platform-dashboard-'.uniqid('', true).'@test.local',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole(UserRole::SystemOperator->value);

        return $user->fresh();
    }
}

