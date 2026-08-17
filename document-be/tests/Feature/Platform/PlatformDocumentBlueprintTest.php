<?php

namespace Tests\Feature\Platform;

use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\PlatformIndustry;
use App\Models\TemplateDocument;
use App\Models\Template;
use App\Models\User;
use App\Notifications\WorkspaceActivityNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class PlatformDocumentBlueprintTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_system_operator_can_add_industry_clone_and_publish_default_template(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $industry = $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ]);
        $industry->assertStatus(201)->assertJsonPath('data.label', 'Accounting');

        $template = $this->postJson('/api/v1/platform/document-blueprints/templates', [
            'industry' => 'accounting',
            'name' => 'Income Verification',
            'description' => 'Default accounting workflow',
        ]);
        $template->assertStatus(201)->assertJsonPath('data.business_type', 'accounting');

        $templateId = (string) $template->json('data.id');
        $this->assertNotEmpty($templateId);

        $this->postJson("/api/v1/platform/document-blueprints/templates/{$templateId}/clone", [
            'target_industry' => 'mortgage',
        ])->assertStatus(201)->assertJsonPath('data.business_type', 'mortgage');

        $this->postJson("/api/v1/platform/document-blueprints/templates/{$templateId}/publish")
            ->assertOk()
            ->assertJsonPath('data.published_at', fn ($v) => is_string($v) && $v !== '');

        $this->assertTrue(
            Template::withoutGlobalScope('organization')
                ->whereNull('organization_id')
                ->where('name', 'like', 'Income Verification%')
                ->count() >= 2
        );
    }

    public function test_platform_viewer_can_read_but_not_manage_document_blueprints(): void
    {
        $viewer = $this->makePlatformUserWithRole(UserRole::PlatformViewer);
        Sanctum::actingAs($viewer);

        $this->getJson('/api/v1/platform/document-blueprints/industries')->assertOk();
        $this->getJson('/api/v1/platform/document-blueprints/templates')->assertOk();
        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Blocked',
        ])->assertStatus(403);
    }

    public function test_cannot_delete_business_type_when_blocking_subscriptions_exist(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        Organization::factory()->create([
            'business_type' => 'accounting',
            'subscription_status' => 'active',
        ]);

        $this->deleteJson('/api/v1/platform/document-blueprints/industries/accounting')
            ->assertStatus(409)
            ->assertJsonPath('error.code', 'CATEGORY_IN_USE')
            ->assertJsonPath('error.details.tenant_count', 1);
    }

    public function test_can_delete_unused_business_type(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        Organization::factory()->create([
            'business_type' => 'accounting',
            'subscription_status' => 'canceled',
        ]);

        $this->deleteJson('/api/v1/platform/document-blueprints/industries/accounting')
            ->assertOk()
            ->assertJsonPath('data.deleted', true);
    }

    public function test_can_archive_business_type_in_use(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        Organization::factory()->create([
            'business_type' => 'accounting',
            'subscription_status' => 'active',
        ]);

        $this->postJson('/api/v1/platform/document-blueprints/industries/accounting/archive')
            ->assertOk()
            ->assertJsonPath('data.status', 'archived');

        $this->assertDatabaseHas('audit_logs', ['action' => 'platform_industry.archived']);
    }

    public function test_cannot_delete_category_or_document_when_they_are_in_use(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        $category = $this->postJson('/api/v1/platform/document-blueprints/categories', [
            'industry' => 'accounting',
            'name' => 'Tax',
        ])->assertStatus(201);
        $categoryId = (string) $category->json('data.id');

        $document = $this->postJson('/api/v1/platform/document-blueprints/documents', [
            'industry' => 'accounting',
            'name' => 'Tax Return',
            'category' => 'Tax',
        ])->assertStatus(201);
        $documentId = (string) $document->json('data.id');

        $template = Template::withoutGlobalScope('organization')->create([
            'organization_id' => null,
            'business_type' => 'accounting',
            'name' => 'Accounting checklist',
            'default_due_days' => 14,
            'created_by_id' => $operator->id,
        ]);
        TemplateDocument::query()->create([
            'template_id' => $template->id,
            'name' => 'Tax Return',
            'category' => 'Tax',
            'description' => 'Upload tax return',
            'is_required' => true,
            'applies_to_primary' => true,
            'applies_to_secondary' => false,
            'accepted_formats' => ['pdf'],
            'max_size_mb' => 20,
            'position' => 0,
        ]);

        $this->deleteJson("/api/v1/platform/document-blueprints/categories/{$categoryId}")
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'category.in_use');

        $this->deleteJson("/api/v1/platform/document-blueprints/documents/{$documentId}")
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'document.in_use');
    }

    public function test_can_list_and_create_categories_via_business_scoped_routes(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Legal Tech',
        ])->assertStatus(201);

        $industry = PlatformIndustry::query()->where('key', 'legal_tech')->firstOrFail();

        $this->getJson("/api/v1/platform/document-blueprints/businesses/{$industry->uuid}/categories")
            ->assertOk()
            ->assertJsonCount(0, 'data.items');

        $this->postJson("/api/v1/platform/document-blueprints/businesses/{$industry->uuid}/categories", [
            'name' => 'Compliance',
        ])->assertStatus(201)->assertJsonPath('data.name', 'Compliance');

        $this->getJson('/api/v1/platform/document-blueprints/businesses/legal_tech/categories')
            ->assertOk()
            ->assertJsonCount(1, 'data.items');
    }

    public function test_creating_blueprint_category_notifies_matching_org_admins(): void
    {
        Notification::fake();

        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        $org = Organization::factory()->create([
            'business_type' => 'accounting',
        ]);
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        $created = $this->postJson('/api/v1/platform/document-blueprints/categories', [
            'industry' => 'accounting',
            'name' => 'Payroll',
        ])->assertStatus(201)->assertJsonPath('data.visible_to_tenants', false);
        $categoryId = (string) $created->json('data.id');

        Notification::assertNotSentTo($admin, WorkspaceActivityNotification::class);
        Notification::assertNotSentTo($broker, WorkspaceActivityNotification::class);

        $this->patchJson("/api/v1/platform/document-blueprints/categories/{$categoryId}", [
            'visible_to_tenants' => true,
        ])->assertOk();

        Notification::assertSentTo($admin, WorkspaceActivityNotification::class);
        Notification::assertNotSentTo($broker, WorkspaceActivityNotification::class);
    }

    public function test_creating_blueprint_document_notifies_matching_org_admins(): void
    {
        Notification::fake();

        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        $org = Organization::factory()->create([
            'business_type' => 'accounting',
        ]);
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        $this->postJson('/api/v1/platform/document-blueprints/documents', [
            'industry' => 'accounting',
            'name' => 'Ledger export',
        ])->assertStatus(201);

        Notification::assertSentTo($admin, WorkspaceActivityNotification::class, function (
            WorkspaceActivityNotification $notification,
        ) use ($admin): bool {
            $data = $notification->toArray($admin);

            return ($data['type'] ?? null) === 'blueprint_document_created';
        });
        Notification::assertNotSentTo($broker, WorkspaceActivityNotification::class);
    }

    public function test_creating_global_blueprint_document_notifies_admins_across_verticals(): void
    {
        Notification::fake();

        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);
        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Mortgage',
        ])->assertStatus(201);

        $orgAccounting = Organization::factory()->create(['business_type' => 'accounting']);
        $adminAccounting = User::factory()->inOrganization($orgAccounting)->create();
        $adminAccounting->assignRole(UserRole::Admin->value);

        $orgMortgage = Organization::factory()->create(['business_type' => 'mortgage']);
        $adminMortgage = User::factory()->inOrganization($orgMortgage)->create();
        $adminMortgage->assignRole(UserRole::Admin->value);

        $this->postJson('/api/v1/platform/document-blueprints/documents', [
            'industry' => 'accounting',
            'name' => 'Universal ID',
            'published_to_all_businesses' => true,
        ])->assertStatus(201);

        Notification::assertSentTo($adminAccounting, WorkspaceActivityNotification::class);
        Notification::assertSentTo($adminMortgage, WorkspaceActivityNotification::class);
    }

    public function test_archiving_blueprint_document_notifies_tenant_admins(): void
    {
        Notification::fake();

        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        $org = Organization::factory()->create(['business_type' => 'accounting']);
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        $created = $this->postJson('/api/v1/platform/document-blueprints/documents', [
            'industry' => 'accounting',
            'name' => 'Quarterly statement',
        ])->assertStatus(201);
        $documentId = (string) $created->json('data.id');

        Notification::fake();

        $this->patchJson("/api/v1/platform/document-blueprints/documents/{$documentId}", [
            'status' => 'inactive',
        ])->assertOk();

        Notification::assertSentTo($admin, WorkspaceActivityNotification::class, function (
            WorkspaceActivityNotification $notification,
        ) use ($admin): bool {
            $data = $notification->toArray($admin);

            return ($data['type'] ?? null) === 'blueprint_document_archived';
        });
    }

    public function test_archiving_blueprint_category_notifies_tenant_admins(): void
    {
        Notification::fake();

        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        $org = Organization::factory()->create([
            'business_type' => 'accounting',
        ]);
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        $created = $this->postJson('/api/v1/platform/document-blueprints/categories', [
            'industry' => 'accounting',
            'name' => 'Tax Forms',
        ])->assertStatus(201);
        $categoryId = (string) $created->json('data.id');

        $this->patchJson("/api/v1/platform/document-blueprints/categories/{$categoryId}", [
            'visible_to_tenants' => true,
        ])->assertOk();

        Notification::fake();

        $this->patchJson("/api/v1/platform/document-blueprints/categories/{$categoryId}", [
            'status' => 'inactive',
        ])->assertOk();

        Notification::assertSentTo($admin, WorkspaceActivityNotification::class, function (
            WorkspaceActivityNotification $notification,
            array $channels,
        ) use ($admin): bool {
            $payload = $notification->toArray($admin);

            return ($payload['title'] ?? '') === 'Category archived';
        });
    }

    public function test_tenant_category_api_includes_platform_defaults_for_vertical(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        $created = $this->postJson('/api/v1/platform/document-blueprints/categories', [
            'industry' => 'accounting',
            'name' => 'Quarterly Reports',
        ])->assertStatus(201);
        $categoryId = (string) $created->json('data.id');
        $this->assertNotSame('', $categoryId);

        $this->patchJson("/api/v1/platform/document-blueprints/categories/{$categoryId}", [
            'visible_to_tenants' => true,
        ])->assertOk();

        $org = Organization::factory()->create([
            'business_type' => 'accounting',
        ]);
        $tenant = User::factory()->inOrganization($org)->create();
        $tenant->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($tenant);

        $response = $this->getJson('/api/v1/document-categories');
        $response->assertOk();
        $names = collect($response->json('data'))->pluck('name')->all();
        $this->assertContains('Quarterly Reports', $names);
    }

    public function test_tenant_category_api_hides_draft_platform_categories(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        $this->postJson('/api/v1/platform/document-blueprints/categories', [
            'industry' => 'accounting',
            'name' => 'Draft Only Category',
        ])->assertStatus(201)->assertJsonPath('data.visible_to_tenants', false);

        $org = Organization::factory()->create([
            'business_type' => 'accounting',
        ]);
        $tenant = User::factory()->inOrganization($org)->create();
        $tenant->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($tenant);

        $draftResponse = $this->getJson('/api/v1/document-categories');
        $draftResponse->assertOk();
        $names = collect($draftResponse->json('data'))->pluck('name')->all();
        $this->assertNotContains('Draft Only Category', $names);
    }

    public function test_global_blueprint_category_is_visible_to_all_tenant_verticals(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);
        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Mortgage',
        ])->assertStatus(201);

        $created = $this->postJson('/api/v1/platform/document-blueprints/categories', [
            'industry' => 'accounting',
            'name' => 'Government ID',
            'published_to_all_businesses' => true,
        ])->assertStatus(201)->assertJsonPath('data.published_to_all_businesses', true);
        $globalCategoryId = (string) $created->json('data.id');

        $this->patchJson("/api/v1/platform/document-blueprints/categories/{$globalCategoryId}", [
            'visible_to_tenants' => true,
        ])->assertOk();

        $orgMortgage = Organization::factory()->create([
            'business_type' => 'mortgage',
        ]);
        $tenant = User::factory()->inOrganization($orgMortgage)->create();
        $tenant->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($tenant);

        $response = $this->getJson('/api/v1/document-categories');
        $response->assertOk();
        $names = collect($response->json('data'))->pluck('name')->all();
        $this->assertContains('Government ID', $names);
    }

    public function test_platform_operator_can_create_category_for_archived_industry(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Legacy Vertical',
        ])->assertStatus(201);

        $this->postJson('/api/v1/platform/document-blueprints/industries/legacy_vertical/archive')
            ->assertOk();

        $this->postJson('/api/v1/platform/document-blueprints/categories', [
            'industry' => 'legacy_vertical',
            'name' => 'Catch-up bucket',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Catch-up bucket');
    }

    public function test_system_operator_can_update_delete_default_template_and_manage_line_documents(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);

        $this->postJson('/api/v1/platform/document-blueprints/categories', [
            'industry' => 'accounting',
            'name' => 'Tax',
        ])->assertStatus(201);

        $created = $this->postJson('/api/v1/platform/document-blueprints/templates', [
            'industry' => 'accounting',
            'name' => 'Onboarding pack',
            'default_due_days' => 21,
        ])->assertStatus(201);
        $templateId = (string) $created->json('data.id');
        $this->assertSame(21, (int) $created->json('data.default_due_days'));

        $this->patchJson("/api/v1/platform/document-blueprints/templates/{$templateId}", [
            'name' => 'Onboarding pack v2',
        ])->assertOk()->assertJsonPath('data.name', 'Onboarding pack v2');

        $withDoc = $this->postJson("/api/v1/platform/document-blueprints/templates/{$templateId}/documents", [
            'name' => 'W-2',
            'category' => 'Tax',
        ])->assertStatus(201);
        $docUuid = (string) $withDoc->json('data.documents.0.id');
        $this->assertNotSame('', $docUuid);

        $this->patchJson("/api/v1/platform/document-blueprints/templates/{$templateId}/documents/{$docUuid}", [
            'name' => 'W-2 corrected',
        ])->assertOk();

        $listed = $this->getJson('/api/v1/platform/document-blueprints/templates?industry=accounting')->assertOk();
        $names = collect($listed->json('data.items'))
            ->flatMap(fn (array $t) => $t['documents'] ?? [])
            ->pluck('name')
            ->all();
        $this->assertContains('W-2 corrected', $names);

        $this->deleteJson("/api/v1/platform/document-blueprints/templates/{$templateId}/documents/{$docUuid}")
            ->assertOk();

        $this->postJson("/api/v1/platform/document-blueprints/templates/{$templateId}/publish")
            ->assertOk()
            ->assertJsonPath('data.published_at', fn ($v) => is_string($v) && $v !== '');

        $this->deleteJson("/api/v1/platform/document-blueprints/templates/{$templateId}")
            ->assertOk()
            ->assertJsonPath('data.deleted', true);
    }

    public function test_global_blueprint_document_lists_under_every_vertical_and_is_visible_to_tenant_library(): void
    {
        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Accounting',
        ])->assertStatus(201);
        $this->postJson('/api/v1/platform/document-blueprints/industries', [
            'label' => 'Mortgage',
        ])->assertStatus(201);

        $this->postJson('/api/v1/platform/document-blueprints/documents', [
            'industry' => 'accounting',
            'name' => 'Universal ID Scan',
            'published_to_all_businesses' => true,
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.published_to_all_businesses', true);

        $mortgageList = $this->getJson('/api/v1/platform/document-blueprints/documents?industry=mortgage')
            ->assertOk();
        $names = collect($mortgageList->json('data.items'))->pluck('name')->all();
        $this->assertContains('Universal ID Scan', $names);

        $org = Organization::factory()->create([
            'business_type' => 'mortgage',
        ]);
        $tenant = User::factory()->inOrganization($org)->create();
        $tenant->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($tenant);

        $tenantDocs = $this->getJson('/api/v1/document-library')->assertOk();
        $tenantNames = collect($tenantDocs->json('data'))->pluck('name')->all();
        $this->assertContains('Universal ID Scan', $tenantNames);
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
            'email' => 'platform-blueprint-'.uniqid('', true).'@test.local',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole($role->value);

        return $user->fresh();
    }
}

