<?php

namespace Tests\Feature\Platform;

use App\Domain\Enums\UserAccountStatus;
use App\Domain\Enums\UserRole;
use App\Mail\TenantPrimaryAdminInvitationMail;
use App\Mail\TenantPrimaryAdminWelcomeMail;
use App\Models\Organization;
use App\Models\PlatformIndustry;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class PlatformManagementApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
        PlatformIndustry::query()->create([
            'key' => 'other',
            'label' => 'Other',
            'position' => 1,
            'is_active' => true,
            'status' => PlatformIndustry::STATUS_ACTIVE,
        ]);
    }

    public function test_system_operator_can_create_organization_with_referral_code(): void
    {
        Mail::fake();

        $op = $this->makeSystemOperator();
        $existingOrg = Organization::factory()->create();
        $referrer = User::factory()->inOrganization($existingOrg)->create([
            'referral_code' => 'ZYXWVUTSRQ',
        ]);
        Sanctum::actingAs($op);

        $other = PlatformIndustry::query()->where('key', 'other')->firstOrFail();

        $adminEmail = 'admin-ref-'.uniqid('', true).'@tenant.test';

        $this->postJson('/api/v1/platform/organizations', [
            'name' => 'Referred By Link Org',
            'timezone' => 'UTC',
            'retention_profile' => 'standard',
            'business_category_uuid' => $other->uuid,
            'referral_code' => 'ZYXWVUTSRQ',
            ...$this->primaryAdminPayload($adminEmail),
        ])->assertStatus(201)
            ->assertJsonPath('data.name', 'Referred By Link Org')
            ->assertJsonPath('meta.primary_admin.welcome_email_sent', true);

        Mail::assertQueued(TenantPrimaryAdminWelcomeMail::class, fn (TenantPrimaryAdminWelcomeMail $m): bool => $m->hasTo($adminEmail));

        $created = Organization::query()->where('name', 'Referred By Link Org')->first();
        $this->assertNotNull($created);
        $this->assertSame($referrer->id, $created->referred_by_user_id);
    }

    public function test_system_operator_can_create_and_update_organization(): void
    {
        Mail::fake();

        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $other = PlatformIndustry::query()->where('key', 'other')->firstOrFail();

        $adminEmail = 'admin-broker-'.uniqid('', true).'@tenant.test';

        $r = $this->postJson('/api/v1/platform/organizations', [
            'name' => 'Test Broker Co',
            'timezone' => 'Australia/Sydney',
            'retention_profile' => 'standard',
            'business_category_uuid' => $other->uuid,
            'team_member_limit' => 2,
            ...$this->primaryAdminPayload($adminEmail),
        ]);
        $r->assertStatus(201)
            ->assertJsonPath('data.name', 'Test Broker Co')
            ->assertJsonPath('data.team_member_limit', 2)
            ->assertJsonPath('meta.primary_admin.invite_sent', false)
            ->assertJsonPath('meta.primary_admin.welcome_email_sent', true);

        Mail::assertQueued(TenantPrimaryAdminWelcomeMail::class, fn (TenantPrimaryAdminWelcomeMail $m): bool => $m->hasTo($adminEmail));

        $id = (string) $r->json('data.id');
        $this->assertNotEmpty($id);

        $this->postJson('/api/v1/auth/login', [
            'email' => $adminEmail,
            'password' => 'SecurePass8!',
        ])->assertOk();

        $tenantAdmin = User::withoutGlobalScope('organization')
            ->where('email', $adminEmail)
            ->first();
        $this->assertNotNull($tenantAdmin);
        $this->assertSame(UserAccountStatus::Active, $tenantAdmin->account_status);

        $this->patchJson('/api/v1/platform/organizations/'.$id, [
            'name' => 'Test Broker Co Renamed',
            'team_member_limit' => 5,
        ])->assertOk()
            ->assertJsonPath('data.name', 'Test Broker Co Renamed')
            ->assertJsonPath('data.team_member_limit', 5);
    }

    public function test_system_operator_can_suspend_and_reactivate_organization(): void
    {
        $org = Organization::factory()->create([
            'subscription_status' => 'active',
            'suspended_at' => null,
        ]);
        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $this->postJson("/api/v1/platform/organizations/{$org->uuid}/suspend")
            ->assertOk()
            ->assertJsonPath('data.subscription_status', 'suspended')
            ->assertJsonPath('data.suspended_at', fn ($v) => is_string($v) && $v !== '');

        $this->postJson("/api/v1/platform/organizations/{$org->uuid}/reactivate")
            ->assertOk()
            ->assertJsonPath('data.subscription_status', 'active')
            ->assertJsonPath('data.suspended_at', null);
    }

    public function test_cannot_create_organization_without_business_category_uuid(): void
    {
        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $this->postJson('/api/v1/platform/organizations', [
            'name' => 'Missing Category',
            'timezone' => 'UTC',
            'retention_profile' => 'standard',
            ...$this->primaryAdminPayload(),
        ])->assertStatus(422);
    }

    public function test_cannot_create_organization_when_registry_has_no_selectable_business_types(): void
    {
        PlatformIndustry::query()->delete();

        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $response = $this->postJson('/api/v1/platform/organizations', [
            'name' => 'No Registry',
            'timezone' => 'UTC',
            'business_category_uuid' => (string) Str::uuid(),
            ...$this->primaryAdminPayload(),
        ]);
        $response->assertStatus(422);
        $messages = collect($response->json('error.details.errors', []))->flatten()->filter(fn ($m) => is_string($m))->all();
        $this->assertNotSame([], $messages);
        $this->assertTrue(
            collect($messages)->contains(fn (string $m): bool => str_contains($m, 'business type')),
        );
    }

    public function test_cannot_create_organization_using_registry_row_marked_inactive(): void
    {
        $row = PlatformIndustry::query()->where('key', 'other')->firstOrFail();
        $row->forceFill(['is_active' => false])->save();

        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $this->postJson('/api/v1/platform/organizations', [
            'name' => 'Inactive Vertical',
            'timezone' => 'UTC',
            'business_category_uuid' => $row->uuid,
            ...$this->primaryAdminPayload(),
        ])->assertStatus(422);
    }

    public function test_platform_viewer_cannot_create_organization(): void
    {
        $viewer = $this->makePlatformUserWithRole(UserRole::PlatformViewer);
        Sanctum::actingAs($viewer);

        $this->postJson('/api/v1/platform/organizations', [
            'name' => 'Nope',
            'timezone' => 'UTC',
            ...$this->primaryAdminPayload(),
        ])->assertStatus(403);
    }

    public function test_cannot_delete_organization_with_users(): void
    {
        $org = Organization::factory()->create();
        User::factory()->inOrganization($org)->create();
        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $this->deleteJson('/api/v1/platform/organizations/'.$org->uuid)
            ->assertStatus(409);
    }

    public function test_system_operator_can_create_platform_user_and_cannot_delete_self(): void
    {
        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);

        $create = $this->postJson('/api/v1/platform/operator-users', [
            'name' => 'New Op',
            'email' => 'new-op-'.uniqid('', true).'@test.local',
            'password' => 'very-long-secure-1A!',
            'password_confirmation' => 'very-long-secure-1A!',
            'role' => UserRole::PlatformViewer->value,
        ]);
        $create->assertStatus(201)
            ->assertJsonPath('data.name', 'New Op');

        $id = (string) $create->json('data.id');
        $this->getJson('/api/v1/platform/operator-users/'.$id)->assertOk()
            ->assertJsonPath('data.email', $create->json('data.email'));

        $this->deleteJson('/api/v1/platform/operator-users/'.$op->uuid)
            ->assertStatus(409);
    }

    public function test_system_operator_can_delete_another_platform_user(): void
    {
        $other = $this->makeSystemOperator();
        $op = $this->makeSystemOperator();
        $this->assertNotSame($other->id, $op->id);
        Sanctum::actingAs($op);

        $this->deleteJson('/api/v1/platform/operator-users/'.$other->uuid)
            ->assertOk()
            ->assertJsonPath('data.deleted', true);
    }

    public function test_platform_super_admin_bypasses_spatie_for_platform_apis(): void
    {
        config(['smartdocs.platform.super_admin_emails' => ['super-bypass@example.test']]);

        app(PermissionRegistrar::class)->forgetCachedPermissions();
        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Super',
            'email' => 'super-bypass@example.test',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $this->assertTrue($user->isPlatformSuperAdmin());
        $this->assertCount(0, $user->getAllPermissions());
        Sanctum::actingAs($user->fresh());

        $this->getJson('/api/v1/platform/audit-logs?per_page=1')->assertOk();
        $this->getJson('/api/v1/platform/operator-users?per_page=1')->assertOk();
    }

    public function test_platform_viewer_cannot_create_operator_user(): void
    {
        $viewer = $this->makePlatformUserWithRole(UserRole::PlatformViewer);
        Sanctum::actingAs($viewer);

        $this->postJson('/api/v1/platform/operator-users', [
            'name' => 'X',
            'email' => 'x-'.uniqid('', true).'@test.local',
            'password' => 'very-long-secure-1A!',
            'password_confirmation' => 'very-long-secure-1A!',
            'role' => UserRole::PlatformViewer->value,
        ])->assertStatus(403);
    }

    public function test_duplicate_primary_admin_email_is_rejected(): void
    {
        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);
        $other = PlatformIndustry::query()->where('key', 'other')->firstOrFail();

        $email = 'dup-admin-'.uniqid('', true).'@tenant.test';

        $this->postJson('/api/v1/platform/organizations', [
            'name' => 'Org One',
            'timezone' => 'UTC',
            'business_category_uuid' => $other->uuid,
            ...$this->primaryAdminPayload($email),
        ])->assertStatus(201);

        $this->postJson('/api/v1/platform/organizations', [
            'name' => 'Org Two',
            'timezone' => 'UTC',
            'business_category_uuid' => $other->uuid,
            ...$this->primaryAdminPayload($email),
        ])->assertStatus(422);
    }

    public function test_primary_admin_invite_email_is_sent_when_password_omitted(): void
    {
        Mail::fake();

        $op = $this->makeSystemOperator();
        Sanctum::actingAs($op);
        $other = PlatformIndustry::query()->where('key', 'other')->firstOrFail();

        $email = 'invite-admin-'.uniqid('', true).'@tenant.test';

        $this->postJson('/api/v1/platform/organizations', [
            'name' => 'Invite Org',
            'timezone' => 'UTC',
            'business_category_uuid' => $other->uuid,
            'primary_admin_name' => 'Pat Invite',
            'primary_admin_email' => $email,
        ])
            ->assertStatus(201)
            ->assertJsonPath('meta.primary_admin.invite_sent', true)
            ->assertJsonPath('meta.primary_admin.welcome_email_sent', false)
            ->assertJsonPath('meta.primary_admin.account_status', 'invited');

        Mail::assertQueued(TenantPrimaryAdminInvitationMail::class, fn (TenantPrimaryAdminInvitationMail $m): bool => $m->hasTo($email));
        Mail::assertNotQueued(TenantPrimaryAdminWelcomeMail::class);

        $user = User::withoutGlobalScope('organization')->where('email', $email)->first();
        $this->assertNotNull($user);
        $this->assertSame(UserAccountStatus::Invited, $user->account_status);
        $this->assertNotNull($user->invitation_token_hash);
    }

    /**
     * @return array<string, string>
     */
    private function primaryAdminPayload(?string $email = null): array
    {
        $addr = $email ?? ('admin-'.uniqid('', true).'@tenant.test');

        return [
            'primary_admin_name' => 'Primary Admin',
            'primary_admin_email' => $addr,
            'primary_admin_password' => 'SecurePass8!',
            'primary_admin_password_confirmation' => 'SecurePass8!',
        ];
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
