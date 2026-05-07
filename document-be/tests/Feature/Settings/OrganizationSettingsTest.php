<?php

namespace Tests\Feature\Settings;

use App\Domain\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrganizationSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_org_settings_show_defaults_and_business_type(): void
    {
        $org = Organization::factory()->create(['business_type' => 'mortgage_finance']);
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/settings/organization')
            ->assertOk()
            ->assertJsonPath('data.business_type', 'mortgage_finance')
            ->assertJsonPath('data.settings.email.invitation_template', 'classic')
            ->assertJsonPath('data.settings.sms.invitation_template', 'standard')
            ->assertJsonPath('data.settings.integrations.twilio.is_configured', false)
            ->assertJsonPath('data.settings.integrations.messaging.is_configured', false)
            ->assertJsonPath('data.settings.integrations.messaging.driver', null)
            ->assertJsonPath('data.settings.ui.sidebar_variant', 'inset')
            ->assertJsonPath('data.settings.documents.allow_portal_upload_after_due_at', true);
    }

    public function test_org_settings_can_be_updated(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($user);

        $payload = [
            'settings' => [
                'branding' => [
                    'title_text' => 'Finconnex Financial Services',
                    'theme_color' => '#686FB1',
                ],
                'email' => [
                    'invitation_template' => 'modern',
                ],
                'ui' => [
                    'density' => 'compact',
                    'start_screen' => 'requests',
                ],
            ],
        ];

        $this->patchJson('/api/v1/settings/organization', $payload)
            ->assertOk()
            ->assertJsonPath('data.settings.branding.title_text', 'Finconnex Financial Services')
            ->assertJsonPath('data.settings.email.invitation_template', 'modern')
            ->assertJsonPath('data.settings.ui.start_screen', 'requests');

        $saved = $org->fresh()->settings ?? [];
        $this->assertSame('modern', data_get($saved, 'email.invitation_template'));
    }

    public function test_org_settings_can_set_invitation_template_to_regular(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/settings/organization', [
            'settings' => [
                'email' => [
                    'invitation_template' => 'regular',
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.settings.email.invitation_template', 'regular');

        $this->assertSame('regular', data_get($org->fresh()->settings, 'email.invitation_template'));
    }

    public function test_org_settings_can_toggle_portal_upload_after_due_date(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/settings/organization', [
            'settings' => [
                'documents' => [
                    'allow_portal_upload_after_due_at' => false,
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.settings.documents.allow_portal_upload_after_due_at', false);

        $this->assertFalse((bool) data_get($org->fresh()->settings, 'documents.allow_portal_upload_after_due_at'));
    }

    public function test_org_settings_can_set_sms_invitation_template(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/settings/organization', [
            'settings' => [
                'sms' => [
                    'invitation_template' => 'short',
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.settings.sms.invitation_template', 'short');

        $this->assertSame('short', data_get($org->fresh()->settings, 'sms.invitation_template'));
    }

    public function test_org_settings_can_store_clicksend_provider_configuration(): void
    {
        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create();
        $user->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($user);

        $plainKey = 'clicksend-api-key-123';
        $payload = [
            'settings' => [
                'integrations' => [
                    'messaging' => [
                        'driver' => 'clicksend',
                        'clicksend' => [
                            'username' => 'api-user@example.com',
                            'from_number' => '+61400123456',
                            'api_key' => $plainKey,
                        ],
                    ],
                ],
            ],
        ];

        $this->patchJson('/api/v1/settings/organization', $payload)
            ->assertOk()
            ->assertJsonPath('data.settings.integrations.messaging.driver', 'clicksend')
            ->assertJsonPath('data.settings.integrations.messaging.clicksend.username', 'api-user@example.com')
            ->assertJsonPath('data.settings.integrations.messaging.clicksend.from_number', '+61400123456')
            ->assertJsonMissingPath('data.settings.integrations.messaging.clicksend.api_key');

        $saved = $org->fresh()->settings ?? [];
        $encrypted = data_get($saved, 'integrations.messaging.clicksend.api_key');
        $this->assertIsString($encrypted);
        $this->assertNotSame($plainKey, $encrypted);
        $this->assertSame($plainKey, Crypt::decryptString((string) $encrypted));
    }
}

