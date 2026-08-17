<?php

namespace Tests\Feature\Compliance;

use App\Domain\Enums\UserRole;
use App\Models\DataSubjectRequest;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DataSubjectRequestTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_and_complete_data_subject_request(): void
    {
        [$org, $admin] = $this->adminInOrganization();
        Sanctum::actingAs($admin);

        DocumentRequest::factory()->for($org)->create([
            'primary_applicant_name' => 'Jane Citizen',
            'primary_applicant_email' => 'jane@example.com',
        ]);

        $create = $this->postJson('/api/v1/compliance/data-requests', [
            'subject_type' => 'applicant',
            'subject_name' => 'Jane Citizen',
            'subject_email' => 'jane@example.com',
            'request_type' => DataSubjectRequest::TYPE_ACCESS_EXPORT,
            'legal_region' => 'au',
            'request_notes' => 'Access request from support inbox.',
        ]);

        $create->assertStatus(201)
            ->assertJsonPath('data.subject_email', 'jane@example.com')
            ->assertJsonPath('data.status', DataSubjectRequest::STATUS_OPEN);

        $id = (string) $create->json('data.id');
        $this->assertNotSame('', $id);

        $this->patchJson("/api/v1/compliance/data-requests/{$id}", [
            'status' => DataSubjectRequest::STATUS_COMPLETED,
            'resolution_notes' => 'Export package generated and sent securely.',
        ])->assertOk()
            ->assertJsonPath('data.status', DataSubjectRequest::STATUS_COMPLETED)
            ->assertJsonPath('data.result_payload.kind', 'access_export')
            ->assertJsonPath('data.result_payload.summary.matching_request_count', 1);

        $this->assertDatabaseHas('audit_logs', [
            'organization_id' => $org->id,
            'action' => 'data_subject_request.created',
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'organization_id' => $org->id,
            'action' => 'data_subject_request.updated',
        ]);
    }

    public function test_non_admin_cannot_manage_data_subject_requests(): void
    {
        [$org, $broker] = $this->brokerInOrganization();
        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/compliance/data-requests')->assertForbidden();

        $this->postJson('/api/v1/compliance/data-requests', [
            'subject_type' => 'applicant',
            'subject_email' => 'applicant@example.com',
            'request_type' => DataSubjectRequest::TYPE_ACCESS_EXPORT,
        ])->assertForbidden();
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    private function adminInOrganization(): array
    {
        $org = Organization::factory()->create();
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        return [$org, $admin];
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    private function brokerInOrganization(): array
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        return [$org, $broker];
    }
}
