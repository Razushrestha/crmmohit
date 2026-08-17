<?php

namespace Tests\Feature\Auth;

use App\Domain\Enums\AppPermission;
use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_me_includes_role_and_permission_names(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($user);

        $res = $this->getJson('/api/v1/me');

        $res->assertOk();
        $this->assertContains(UserRole::Broker->value, $res->json('data.roles') ?? []);
        $this->assertContains(
            AppPermission::RequestsView->value,
            $res->json('data.permissions') ?? [],
        );
    }

    public function test_user_can_set_contact_email_for_notification_copy(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/me', [
            'name' => $user->name,
            'phone' => $user->phone,
            'contact_email' => 'work-copy@client.example',
            'notify_copy_to_contact' => true,
        ])->assertOk()
            ->assertJsonPath('data.contact_email', 'work-copy@client.example')
            ->assertJsonPath('data.notify_copy_to_contact', true);
    }

    public function test_user_can_patch_display_name_and_phone(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create(['name' => 'Old', 'phone' => null]);
        $user->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/me', [
            'name' => 'New Name',
            'phone' => '+61400111222',
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'New Name')
            ->assertJsonPath('data.phone', '+61400111222');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'New Name',
            'phone' => '+61400111222',
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'user.updated',
            'actor_user_id' => $user->id,
        ]);
    }

    public function test_profile_update_requires_name(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/me', [
            'phone' => '+61400',
        ])
            ->assertStatus(422);
    }

    public function test_user_with_password_can_change_password(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create([
            'password' => Hash::make('old-secret-1'),
        ]);
        $user->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($user);

        $this->putJson('/api/v1/me/password', [
            'current_password' => 'old-secret-1',
            'password' => 'new-secret-2-secure',
            'password_confirmation' => 'new-secret-2-secure',
        ])
            ->assertOk()
            ->assertJsonPath('data.id', $user->uuid);

        $user->refresh();
        $this->assertTrue(Hash::check('new-secret-2-secure', (string) $user->password));

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'user.password_changed',
            'actor_user_id' => $user->id,
        ]);
    }

    public function test_wrong_current_password_rejected(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create([
            'password' => Hash::make('old-secret-1'),
        ]);
        $user->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($user);

        $this->putJson('/api/v1/me/password', [
            'current_password' => 'wrong',
            'password' => 'new-secret-2-secure',
            'password_confirmation' => 'new-secret-2-secure',
        ])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'validation_failed')
            ->assertJsonPath('error.details.errors.current_password.0', 'The current password is incorrect.');

        $this->assertSame(
            0,
            (int) \App\Models\AuditLog::query()
                ->where('action', 'user.password_changed')
                ->where('actor_user_id', $user->id)
                ->count(),
        );
    }

    public function test_external_user_cannot_change_password(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->external()->create();
        $user->assignRole(UserRole::PrimaryApplicant->value);
        Sanctum::actingAs($user);

        $this->putJson('/api/v1/me/password', [
            'current_password' => 'x',
            'password' => 'new-secret-2-secure',
            'password_confirmation' => 'new-secret-2-secure',
        ])
            ->assertStatus(403);
    }
}
