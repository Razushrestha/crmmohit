<?php

namespace Tests\Feature\Documents;

use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\InProgress;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DocumentReviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_broker_can_approve_document(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create([
            'request_id' => $request->id,
            'status' => Document::STATUS_SUBMITTED,
        ]);

        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/documents/{$document->uuid}/review", [
            'decision' => 'approved',
        ]);

        $response->assertOk()->assertJsonPath('data.status', 'approved');

        $this->assertSame(Document::STATUS_APPROVED, $document->fresh()->status);
        $this->assertNotNull($document->fresh()->approved_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'document.approved']);
    }

    public function test_approving_last_required_document_marks_request_completed(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state([
                'assigned_broker_id' => $broker->id,
                'created_by_id' => $broker->id,
                'state' => AwaitingReview::class,
            ])->create();

        $docA = Document::factory()->create([
            'request_id' => $request->id,
            'is_required' => true,
            'position' => 0,
            'status' => Document::STATUS_SUBMITTED,
        ]);
        $docB = Document::factory()->create([
            'request_id' => $request->id,
            'is_required' => true,
            'position' => 1,
            'status' => Document::STATUS_SUBMITTED,
        ]);

        Sanctum::actingAs($broker);
        Queue::fake();

        $this->postJson("/api/v1/documents/{$docA->uuid}/review", [
            'decision' => 'approved',
        ])->assertOk();

        $this->assertSame('awaiting_review', (string) $request->fresh()->state);

        $this->postJson("/api/v1/documents/{$docB->uuid}/review", [
            'decision' => 'approved',
        ])->assertOk();

        $this->assertSame('completed', (string) $request->fresh()->state);
    }

    public function test_not_applicable_required_document_still_allows_completion(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state([
                'assigned_broker_id' => $broker->id,
                'created_by_id' => $broker->id,
                'state' => AwaitingReview::class,
            ])->create();

        Document::factory()->create([
            'request_id' => $request->id,
            'is_required' => true,
            'position' => 0,
            'status' => Document::STATUS_NOT_APPLICABLE,
        ]);
        $docB = Document::factory()->create([
            'request_id' => $request->id,
            'is_required' => true,
            'position' => 1,
            'status' => Document::STATUS_SUBMITTED,
        ]);

        Sanctum::actingAs($broker);
        Queue::fake();

        $this->postJson("/api/v1/documents/{$docB->uuid}/review", [
            'decision' => 'approved',
        ])->assertOk();

        $this->assertSame('completed', (string) $request->fresh()->state);
    }

    public function test_rejected_review_requires_reason(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create(['request_id' => $request->id]);

        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/documents/{$document->uuid}/review", [
            'decision' => 'rejected',
        ]);

        $response->assertStatus(422);
    }

    public function test_rejecting_document_moves_request_back_to_in_progress(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state([
                'assigned_broker_id' => $broker->id,
                'created_by_id' => $broker->id,
                'state' => AwaitingReview::class,
            ])->create();
        $document = Document::factory()->create([
            'request_id' => $request->id,
            'status' => Document::STATUS_SUBMITTED,
            'is_required' => true,
        ]);

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/documents/{$document->uuid}/review", [
            'decision' => 'rejected',
            'reason' => 'Please provide a clearer copy.',
        ])->assertOk();

        $this->assertInstanceOf(InProgress::class, $request->fresh()->state);
    }

    public function test_rejecting_document_reopens_completed_request(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state([
                'assigned_broker_id' => $broker->id,
                'created_by_id' => $broker->id,
                'state' => Completed::class,
                'completed_at' => now(),
            ])->create();
        $document = Document::factory()->create([
            'request_id' => $request->id,
            'status' => Document::STATUS_APPROVED,
            'is_required' => true,
        ]);

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/documents/{$document->uuid}/review", [
            'decision' => 'replacement_requested',
            'reason' => 'Need a newer statement.',
        ])->assertOk();

        $request->refresh();
        $this->assertInstanceOf(InProgress::class, $request->state);
        $this->assertNull($request->completed_at);
    }

    public function test_review_from_another_org_is_forbidden(): void
    {
        [$orgA, $brokerA] = $this->brokerIn();
        [$orgB] = $this->brokerIn();

        $otherRequest = DocumentRequest::factory()->for($orgB)->create([
            'assigned_broker_id' => User::factory()->inOrganization($orgB),
            'created_by_id' => User::factory()->inOrganization($orgB),
        ]);
        $otherDocument = Document::factory()->create(['request_id' => $otherRequest->id]);

        Sanctum::actingAs($brokerA);

        // Org-scoped global scope will hide the document, so the route
        // model binding surfaces a 404 rather than a 403.
        $response = $this->postJson("/api/v1/documents/{$otherDocument->uuid}/review", [
            'decision' => 'approved',
        ]);

        $this->assertContains($response->status(), [403, 404]);
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    private function brokerIn(): array
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        return [$org, $broker];
    }
}
