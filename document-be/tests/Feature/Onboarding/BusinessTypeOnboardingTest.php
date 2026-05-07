<?php

namespace Tests\Feature\Onboarding;

use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\PlatformIndustry;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BusinessTypeOnboardingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        PlatformIndustry::query()->create([
            'key' => 'mortgage_finance',
            'label' => 'Mortgage Finance',
            'position' => 1,
            'is_active' => true,
            'status' => PlatformIndustry::STATUS_ACTIVE,
        ]);
        PlatformIndustry::query()->create([
            'key' => 'other',
            'label' => 'Other',
            'position' => 2,
            'is_active' => true,
            'status' => PlatformIndustry::STATUS_ACTIVE,
        ]);
    }

    public function test_tenant_user_can_set_business_type_once(): void
    {
        $org = Organization::factory()->withoutBusinessType()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);

        Sanctum::actingAs($user);

        $mortgageUuid = (string) PlatformIndustry::query()->where('key', 'mortgage_finance')->value('uuid');

        $response = $this->postJson('/api/v1/onboarding/business-type', [
            'business_category_uuid' => $mortgageUuid,
        ]);

        $response->assertOk()
            ->assertJsonPath('data.organization.business_type', 'mortgage_finance')
            ->assertJsonPath('data.organization.business_category_uuid', $mortgageUuid);
        $this->assertSame('mortgage_finance', $org->fresh()->business_type);
        $this->assertSame($mortgageUuid, $org->fresh()->business_category_uuid);
        $this->assertDatabaseHas('audit_logs', ['action' => 'organization.business_type_set']);
    }

    public function test_cannot_set_business_type_twice(): void
    {
        $org = Organization::factory()->create(['business_type' => 'other']);
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);

        Sanctum::actingAs($user);

        $mortgageUuid = (string) PlatformIndustry::query()->where('key', 'mortgage_finance')->value('uuid');

        $this->postJson('/api/v1/onboarding/business-type', [
            'business_category_uuid' => $mortgageUuid,
        ])->assertStatus(422);
    }

    public function test_setting_same_business_type_again_is_idempotent(): void
    {
        $org = Organization::factory()->create(['business_type' => 'mortgage_finance']);
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);

        Sanctum::actingAs($user);

        $mortgageUuid = (string) PlatformIndustry::query()->where('key', 'mortgage_finance')->value('uuid');

        $this->postJson('/api/v1/onboarding/business-type', [
            'business_category_uuid' => $mortgageUuid,
        ])
            ->assertOk()
            ->assertJsonPath('data.organization.business_type', 'mortgage_finance');
    }

    public function test_template_index_respects_org_vertical(): void
    {
        $org = Organization::factory()->create(['business_type' => 'mortgage_finance']);
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($user);

        $tUniversal = Template::factory()->for($org)->create([
            'name' => 'Universal',
            'business_type' => null,
        ]);
        $tMortgage = Template::factory()->for($org)->create([
            'name' => 'Mortgage only',
            'business_type' => 'mortgage_finance',
        ]);
        Template::factory()->for($org)->create([
            'name' => 'Tax only',
            'business_type' => 'accounting_tax',
        ]);

        $res = $this->getJson('/api/v1/templates?per_page=100');
        $res->assertOk();
        $ids = collect($res->json('data'))->pluck('id');
        $this->assertTrue($ids->contains($tUniversal->uuid));
        $this->assertTrue($ids->contains($tMortgage->uuid));
        $this->assertCount(3, $ids);
    }

    public function test_cannot_onboard_with_archived_business_category_uuid(): void
    {
        $archived = PlatformIndustry::query()->create([
            'key' => 'sunset_vertical',
            'label' => 'Sunset',
            'position' => 99,
            'is_active' => false,
            'status' => PlatformIndustry::STATUS_ARCHIVED,
        ]);

        $org = Organization::factory()->withoutBusinessType()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/onboarding/business-type', [
            'business_category_uuid' => $archived->uuid,
        ])->assertStatus(422);
    }

    public function test_onboarding_business_types_endpoint_returns_active_platform_types(): void
    {
        PlatformIndustry::query()->create([
            'key' => 'legal_conveyancing',
            'label' => 'Legal Conveyancing',
            'position' => 3,
            'is_active' => true,
            'status' => PlatformIndustry::STATUS_ACTIVE,
        ]);
        PlatformIndustry::query()->create([
            'key' => 'archived_type',
            'label' => 'Archived',
            'position' => 4,
            'is_active' => false,
            'status' => PlatformIndustry::STATUS_ARCHIVED,
        ]);

        $org = Organization::factory()->withoutBusinessType()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/onboarding/business-types');
        $response->assertOk();
        $keys = collect($response->json('data.items'))->pluck('key')->all();
        $this->assertContains('mortgage_finance', $keys);
        $this->assertContains('legal_conveyancing', $keys);
        $this->assertNotContains('archived_type', $keys);
    }
}
