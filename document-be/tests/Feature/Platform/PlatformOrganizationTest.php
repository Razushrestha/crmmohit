<?php

namespace Tests\Feature\Platform;

use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class PlatformOrganizationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_system_operator_can_list_organizations(): void
    {
        $orgA = Organization::factory()->create(['name' => 'Alpha', 'slug' => 'alpha-'.uniqid('', true)]);
        $orgB = Organization::factory()->create(['name' => 'Bravo', 'slug' => 'bravo-'.uniqid('', true)]);

        $op = $this->makePlatformUser();
        Sanctum::actingAs($op);

        $response = $this->getJson('/api/v1/platform/organizations?per_page=20');

        $response->assertOk()
            ->assertJsonPath('data.meta.total', 2);

        $names = collect($response->json('data.items'))->pluck('name')->all();
        $this->assertContains('Alpha', $names);
        $this->assertContains('Bravo', $names);
    }

    public function test_broker_cannot_access_platform_organizations_list(): void
    {
        Organization::factory()->create();
        $broker = User::factory()->inOrganization(Organization::first())->create();
        $broker->assignRole(UserRole::Broker->value);

        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/platform/organizations')
            ->assertStatus(403);
    }

    public function test_platform_user_can_scoped_tenant_routes_with_acting_header(): void
    {
        $orgA = Organization::factory()->create();
        $orgB = Organization::factory()->create();

        $this->sendRequestInOrg($orgA);
        $this->sendRequestInOrg($orgB);

        $op = $this->makePlatformUser();
        Sanctum::actingAs($op);

        $this->getJson('/api/v1/requests', ['X-Acting-Organization-Uuid' => $orgA->uuid])
            ->assertOk()
            ->assertJsonCount(1, 'data.items');

        $this->assertTrue(
            AuditLog::query()
                ->where('action', AuditAction::PlatformActingAsOrganization->value)
                ->where('actor_user_id', $op->id)
                ->where('organization_id', $orgA->id)
                ->where('entity_id', $orgA->uuid)
                ->exists(),
        );
    }

    private function makePlatformUser(): User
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
        $user->assignRole(UserRole::SystemOperator->value);

        return $user->fresh();
    }

    private function sendRequestInOrg(Organization $org): \App\Models\DocumentRequest
    {
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($broker);
        $this->postJson('/api/v1/requests', [
            'due_at' => now()->addDays(10)->toIso8601String(),
            'allow_portal_upload_after_due_at' => true,
            'has_secondary_applicant' => false,
            'primary_applicant' => [
                'name' => 'A',
            ],
            'documents' => [
                ['name' => 'Doc', 'is_required' => true, 'max_size_mb' => 5, 'accepted_formats' => ['pdf']],
            ],
        ])->assertCreated();

        return \App\Models\DocumentRequest::where('organization_id', $org->id)->sole();
    }
}
