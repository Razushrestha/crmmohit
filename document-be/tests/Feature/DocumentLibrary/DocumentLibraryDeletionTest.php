<?php

namespace Tests\Feature\DocumentLibrary;

use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\Sent;
use App\Models\Document;
use App\Models\DocumentLibraryItem;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DocumentLibraryDeletionTest extends TestCase
{
    use RefreshDatabase;

    public function test_deletion_preview_reports_active_requests(): void
    {
        $ctx = $this->seedLibraryWithActiveRequest(Sent::class);

        Sanctum::actingAs($ctx['admin']);

        $this->getJson("/api/v1/document-library/{$ctx['library_item']->uuid}/deletion-preview")
            ->assertOk()
            ->assertJsonPath('data.active_request_count', 1)
            ->assertJsonPath('data.blocked_by_active_requests', true)
            ->assertJsonPath('data.can_soft_delete', false);
    }

    public function test_delete_blocked_when_active_request_exists(): void
    {
        $ctx = $this->seedLibraryWithActiveRequest(Sent::class);

        Sanctum::actingAs($ctx['admin']);

        $this->deleteJson("/api/v1/document-library/{$ctx['library_item']->uuid}")
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'library_item.active_requests');
    }

    public function test_archive_allowed_while_active_request_exists(): void
    {
        $ctx = $this->seedLibraryWithActiveRequest(Sent::class);
        $lib = $ctx['library_item'];

        Sanctum::actingAs($ctx['admin']);

        $this->patchJson("/api/v1/document-library/{$lib->uuid}", [
            'name' => $lib->name,
            'category' => $lib->category,
            'default_description' => $lib->default_description,
            'applies_to_primary' => true,
            'applies_to_secondary' => false,
            'accepted_formats' => ['pdf'],
            'max_size_mb' => 20,
            'status' => DocumentLibraryItem::STATUS_ARCHIVED,
        ])->assertOk()
            ->assertJsonPath('data.status', DocumentLibraryItem::STATUS_ARCHIVED);
    }

    public function test_delete_requires_confirmation_when_historical_activity_exists(): void
    {
        $ctx = $this->seedLibraryWithActiveRequest(Completed::class);
        $lib = $ctx['library_item'];
        $document = Document::query()->where('request_id', $ctx['request']->id)->firstOrFail();
        $document->update(['status' => Document::STATUS_SUBMITTED]);

        Sanctum::actingAs($ctx['admin']);

        $this->deleteJson("/api/v1/document-library/{$lib->uuid}")
            ->assertStatus(409)
            ->assertJsonPath('error.code', 'library_item.confirm_historical_delete_required');

        $this->deleteJson("/api/v1/document-library/{$lib->uuid}?confirm_historical=1")
            ->assertOk()
            ->assertJsonPath('data.deleted', true);

        $this->assertSame(DocumentLibraryItem::STATUS_DELETED, $lib->fresh()->status);
    }

    public function test_delete_soft_when_no_usage(): void
    {
        $org = Organization::factory()->create();
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        $lib = DocumentLibraryItem::query()->create([
            'organization_id' => $org->id,
            'business_type' => $org->business_type,
            'name' => 'Unused doc',
            'category' => 'General',
            'status' => DocumentLibraryItem::STATUS_ACTIVE,
            'position' => 0,
            'created_by_id' => $admin->id,
            'updated_by_id' => $admin->id,
        ]);

        Sanctum::actingAs($admin);

        $this->deleteJson("/api/v1/document-library/{$lib->uuid}")
            ->assertOk()
            ->assertJsonPath('data.deleted', true);

        $this->assertSame(DocumentLibraryItem::STATUS_DELETED, $lib->fresh()->status);
    }

    /**
     * @return array{org: Organization, admin: User, library_item: DocumentLibraryItem, request: DocumentRequest}
     */
    private function seedLibraryWithActiveRequest(string $requestState): array
    {
        $org = Organization::factory()->create();
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        $lib = DocumentLibraryItem::query()->create([
            'organization_id' => $org->id,
            'business_type' => $org->business_type,
            'name' => 'Linked payslip',
            'category' => 'Income',
            'status' => DocumentLibraryItem::STATUS_ACTIVE,
            'position' => 0,
            'created_by_id' => $admin->id,
            'updated_by_id' => $admin->id,
        ]);

        $docRequest = DocumentRequest::factory()->create([
            'organization_id' => $org->id,
            'assigned_broker_id' => $admin->id,
            'created_by_id' => $admin->id,
            'state' => $requestState,
        ]);

        Document::factory()->create([
            'request_id' => $docRequest->id,
            'document_library_item_id' => $lib->id,
            'name' => $lib->name,
            'category' => $lib->category,
            'status' => Document::STATUS_REQUESTED,
        ]);

        return [
            'org' => $org,
            'admin' => $admin,
            'library_item' => $lib,
            'request' => $docRequest,
        ];
    }
}
