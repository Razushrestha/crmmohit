<?php

namespace Tests\Feature\Auth;

use App\Domain\Enums\OtpChannel;
use App\Domain\Enums\UserRole;
use App\Domain\Enums\UserType;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OtpTest extends TestCase
{
    use RefreshDatabase;

    public function test_external_user_can_request_and_verify_otp_via_email(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()
            ->external()
            ->inOrganization($org)
            ->create(['email' => 'client@example.com']);

        $user->assignRole(UserRole::PrimaryApplicant->value);

        $this->postJson('/api/v1/auth/otp/request', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'client@example.com',
        ])->assertOk()
            ->assertJsonPath('data.sent', true);

        $code = $this->otpDispatcher->lastCodeFor($user->id);
        $this->assertNotNull($code);

        $this->postJson('/api/v1/auth/otp/verify', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'client@example.com',
            'code' => $code,
        ])->assertOk()
            ->assertJsonStructure([
                'data' => ['token', 'token_type', 'user' => ['id', 'email']],
            ]);

        $this->assertDatabaseHas('audit_logs', ['action' => 'auth.otp.requested']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'auth.otp.verified']);
    }

    public function test_invalid_code_returns_unauthenticated_and_audits_failure(): void
    {
        $org = Organization::factory()->create();
        User::factory()
            ->external()
            ->inOrganization($org)
            ->create(['email' => 'client@example.com']);

        $this->postJson('/api/v1/auth/otp/request', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'client@example.com',
        ])->assertOk();

        $this->postJson('/api/v1/auth/otp/verify', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'client@example.com',
            'code' => '000000',
        ])->assertStatus(401);

        $this->assertDatabaseHas('audit_logs', ['action' => 'auth.otp.failed']);
    }

    public function test_unknown_identifier_is_rejected(): void
    {
        $this->postJson('/api/v1/auth/otp/request', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'ghost@example.com',
        ])
            ->assertStatus(400)
            ->assertJsonPath('error.code', 'identifier_not_recognized');
    }

    public function test_internal_user_can_login_via_email_otp(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()
            ->inOrganization($org)
            ->create([
                'email' => 'broker@example.com',
                'user_type' => UserType::Internal->value,
            ]);

        $user->assignRole(UserRole::Broker->value);

        $this->postJson('/api/v1/auth/otp/request', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'broker@example.com',
        ])->assertOk();

        $code = $this->otpDispatcher->lastCodeFor($user->id);

        $this->postJson('/api/v1/auth/otp/verify', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'broker@example.com',
            'code' => $code,
        ])
            ->assertOk()
            ->assertJsonPath('data.user.roles.0', UserRole::Broker->value);
    }

    public function test_max_attempts_locks_out_code(): void
    {
        $org = Organization::factory()->create();
        User::factory()
            ->external()
            ->inOrganization($org)
            ->create(['email' => 'client@example.com']);

        $this->postJson('/api/v1/auth/otp/request', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'client@example.com',
        ])->assertOk();

        $max = (int) config('smartdocs.otp.max_attempts');

        for ($i = 0; $i < $max; $i++) {
            $this->postJson('/api/v1/auth/otp/verify', [
                'channel' => OtpChannel::Email->value,
                'identifier' => 'client@example.com',
                'code' => '000000',
            ])->assertStatus(401);
        }

        $this->postJson('/api/v1/auth/otp/verify', [
            'channel' => OtpChannel::Email->value,
            'identifier' => 'client@example.com',
            'code' => '000000',
        ])->assertStatus(401);
    }
}
