<?php

namespace Tests\Feature\Requests;

use App\Domain\Enums\UserRole;
use App\Domain\Enums\AuditAction;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\Draft;
use App\Domain\Requests\States\InProgress;
use App\Domain\Requests\States\Sent;
use App\Domain\Requests\States\Viewed;
use App\Mail\Requests\RequestInvitationMail;
use App\Mail\Requests\RequestReminderMail;
use App\Models\Comment;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class RequestLifecycleTest extends TestCase
{
    use RefreshDatabase;

    public function test_broker_creates_request_from_template(): void
    {
        [$org, $broker] = $this->brokerIn();

        $template = Template::factory()->for($org)->create(['default_due_days' => 10]);
        $template->documents()->createMany([
            ['uuid' => (string) Str::uuid(), 'name' => 'Payslip', 'is_required' => true, 'max_size_mb' => 20, 'position' => 0],
            ['uuid' => (string) Str::uuid(), 'name' => 'Driver Licence', 'is_required' => true, 'max_size_mb' => 20, 'position' => 1],
        ]);

        Sanctum::actingAs($broker);

        $response = $this->postJson('/api/v1/requests', [
            'template_uuid' => $template->uuid,
            'due_at' => $this->futureDueAtIso(),
            'allow_portal_upload_after_due_at' => true,
            'primary_applicant' => [
                'name' => 'Jane Client',
                'email' => 'jane@example.com',
                'phone' => '+61400000000',
                'loan_scenario' => 'Owner-occupier refi',
            ],
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.state.value', 'draft')
            ->assertJsonPath('data.template_name', $template->name)
            ->assertJsonCount(2, 'data.documents');

        $this->assertDatabaseCount('requests', 1);
        $this->assertDatabaseCount('documents', 2);
        $this->assertDatabaseHas('audit_logs', ['action' => 'request.created']);
    }

    public function test_broker_can_override_template_per_applicant_document_flags(): void
    {
        [$org, $broker] = $this->brokerIn();

        $template = Template::factory()->for($org)->create();
        $template->documents()->createMany([
            ['uuid' => (string) Str::uuid(), 'name' => 'Payslip', 'is_required' => true, 'max_size_mb' => 20, 'position' => 0, 'applies_to_primary' => true, 'applies_to_secondary' => false],
            ['uuid' => (string) Str::uuid(), 'name' => 'Co-Borrower ID', 'is_required' => true, 'max_size_mb' => 20, 'position' => 1, 'applies_to_primary' => false, 'applies_to_secondary' => true],
        ]);

        Sanctum::actingAs($broker);

        $this->postJson('/api/v1/requests', [
            'template_uuid' => $template->uuid,
            'due_at' => $this->futureDueAtIso(),
            'allow_portal_upload_after_due_at' => true,
            'has_secondary_applicant' => true,
            'secondary_applicant' => ['name' => 'Second', 'email' => 's@example.com'],
            'primary_applicant' => [
                'name' => 'Jane Client',
                'email' => 'jane@example.com',
            ],
            'documents' => [
                [
                    'name' => 'Payslip',
                    'is_required' => true,
                    'max_size_mb' => 20,
                    'applies_to_primary' => true,
                    'applies_to_secondary' => true,
                ],
                [
                    'name' => 'Co-Borrower ID',
                    'is_required' => true,
                    'max_size_mb' => 20,
                    'applies_to_primary' => false,
                    'applies_to_secondary' => true,
                ],
            ],
        ])
            ->assertStatus(201);

        $this->assertDatabaseHas('documents', ['name' => 'Payslip', 'applies_to_primary' => true, 'applies_to_secondary' => true]);
    }

    public function test_template_with_client_documents_rejects_count_mismatch(): void
    {
        [$org, $broker] = $this->brokerIn();

        $template = Template::factory()->for($org)->create();
        $template->documents()->createMany([
            ['uuid' => (string) Str::uuid(), 'name' => 'A', 'is_required' => true, 'max_size_mb' => 20, 'position' => 0],
            ['uuid' => (string) Str::uuid(), 'name' => 'B', 'is_required' => true, 'max_size_mb' => 20, 'position' => 1],
        ]);

        Sanctum::actingAs($broker);

        $this->postJson('/api/v1/requests', [
            'template_uuid' => $template->uuid,
            'due_at' => $this->futureDueAtIso(),
            'allow_portal_upload_after_due_at' => true,
            'primary_applicant' => [
                'name' => 'Jane Client',
                'email' => 'jane@example.com',
            ],
            'documents' => [
                [
                    'name' => 'A',
                    'is_required' => true,
                    'max_size_mb' => 20,
                    'applies_to_primary' => true,
                    'applies_to_secondary' => false,
                ],
            ],
        ])->assertStatus(422);
    }

    public function test_manual_request_requires_documents(): void
    {
        [$org, $broker] = $this->brokerIn();
        Sanctum::actingAs($broker);

        $response = $this->postJson('/api/v1/requests', [
            'due_at' => $this->futureDueAtIso(),
            'allow_portal_upload_after_due_at' => false,
            'primary_applicant' => ['name' => 'Jane Client', 'email' => 'jane@example.com'],
        ]);

        $response->assertStatus(422);
    }

    public function test_request_transitions_draft_to_sent_to_viewed_to_completed(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();

        Sanctum::actingAs($broker);

        // Draft -> Sent
        $this->postJson("/api/v1/requests/{$request->uuid}/transition", ['target' => 'sent', 'confirm_send' => true])
            ->assertOk()
            ->assertJsonPath('data.state.value', 'sent');

        $this->assertInstanceOf(Sent::class, $request->fresh()->state);
        $this->assertNotNull($request->fresh()->sent_at);

        // Sent -> Viewed
        $this->postJson("/api/v1/requests/{$request->uuid}/transition", ['target' => 'viewed'])
            ->assertOk()
            ->assertJsonPath('data.state.value', 'viewed');

        $this->assertInstanceOf(Viewed::class, $request->fresh()->state);

        // Viewed -> In Progress -> Awaiting Review -> Completed
        $this->postJson("/api/v1/requests/{$request->uuid}/transition", ['target' => 'in_progress'])->assertOk();
        $this->postJson("/api/v1/requests/{$request->uuid}/transition", ['target' => 'awaiting_review'])->assertOk();
        $this->postJson("/api/v1/requests/{$request->uuid}/transition", ['target' => 'completed'])->assertOk();

        $request->refresh();
        $this->assertInstanceOf(Completed::class, $request->state);
        $this->assertNotNull($request->completed_at);
        $this->assertTrue($request->state->isTerminal());
    }

    public function test_illegal_transition_is_rejected(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();

        Sanctum::actingAs($broker);

        // Draft -> Completed is not allowed.
        $response = $this->postJson("/api/v1/requests/{$request->uuid}/transition", [
            'target' => 'completed',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('error.code', 'state.invalid_transition');

        $this->assertInstanceOf(Draft::class, $request->fresh()->state);
    }

    public function test_resend_invitation_is_available_after_sent(): void
    {
        Mail::fake();

        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create([
                'state' => Sent::class,
                'primary_applicant_email' => 'jane@example.com',
            ]);

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/requests/{$request->uuid}/resend-invitation")
            ->assertOk()
            ->assertJsonPath('data.resent', true);

        Mail::assertSent(RequestInvitationMail::class, function (RequestInvitationMail $mail) {
            return $mail->hasTo('jane@example.com');
        });

        $this->assertDatabaseHas('audit_logs', [
            'action' => AuditAction::RequestInvitationResent->value,
            'entity_type' => 'request',
            'entity_id' => $request->uuid,
        ]);
    }

    public function test_send_reminder_succeeds_and_dispatches_mailable(): void
    {
        Mail::fake();

        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create([
                'state' => Sent::class,
                'primary_applicant_email' => 'jane@example.com',
            ]);

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/requests/{$request->uuid}/send-reminder", [
            'channels' => ['email'],
        ])
            ->assertOk()
            ->assertJsonPath('data.sent', true);

        Mail::assertQueued(RequestReminderMail::class, fn (RequestReminderMail $mail) => $mail->hasTo('jane@example.com'));
    }

    public function test_additional_document_reopens_completed_request_and_notifies_client(): void
    {
        Mail::fake();
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create([
                'state' => Completed::class,
                'primary_applicant_email' => 'jane@example.com',
                'completed_at' => now(),
            ]);

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/requests/{$request->uuid}/documents", [
            'name' => 'Latest savings statement',
            'category' => 'Assets',
            'description' => 'Most recent statement is required',
            'is_required' => true,
            'applies_to_primary' => true,
            'applies_to_secondary' => false,
            'accepted_formats' => ['pdf', 'jpg'],
            'max_size_mb' => 20,
            'notify_channels' => ['email'],
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Latest savings statement')
            ->assertJsonPath('data.status', 'requested');

        $request->refresh();
        $this->assertInstanceOf(InProgress::class, $request->state);
        $this->assertNull($request->completed_at);
        $this->assertDatabaseHas('comments', [
            'request_id' => $request->id,
            'kind' => Comment::KIND_SYSTEM,
            'body' => 'Additional document requested: Latest savings statement.',
        ]);
        Mail::assertQueued(RequestReminderMail::class, fn (RequestReminderMail $mail) => $mail->hasTo('jane@example.com'));
    }

    public function test_resend_invitation_fails_for_draft(): void
    {
        Mail::fake();

        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create(['primary_applicant_email' => 'jane@example.com']);

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/requests/{$request->uuid}/resend-invitation")
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'request.invitation_resend_unavailable');

        Mail::assertNothingQueued();
    }

    public function test_rejected_transition_records_reason(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/requests/{$request->uuid}/transition", ['target' => 'sent', 'confirm_send' => true]);
        $this->postJson("/api/v1/requests/{$request->uuid}/transition", ['target' => 'viewed']);

        $response = $this->postJson("/api/v1/requests/{$request->uuid}/transition", [
            'target' => 'rejected',
            'reason' => 'Missing payslip, cannot proceed.',
        ]);

        $response->assertOk()->assertJsonPath('data.state.value', 'rejected');

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'request.state_changed',
        ]);
    }

    public function test_request_list_is_org_scoped(): void
    {
        [$orgA, $brokerA] = $this->brokerIn();
        [$orgB, $brokerB] = $this->brokerIn();

        DocumentRequest::factory()->for($orgA)
            ->state(['assigned_broker_id' => $brokerA->id, 'created_by_id' => $brokerA->id])
            ->create(['primary_applicant_name' => 'Alice A']);
        DocumentRequest::factory()->for($orgB)
            ->state(['assigned_broker_id' => $brokerB->id, 'created_by_id' => $brokerB->id])
            ->create(['primary_applicant_name' => 'Bob B']);

        Sanctum::actingAs($brokerA);

        $response = $this->getJson('/api/v1/requests');
        $response->assertOk();

        $names = collect($response->json('data.items'))->pluck('primary_applicant.name')->all();
        $this->assertContains('Alice A', $names);
        $this->assertNotContains('Bob B', $names);
    }

    public function test_external_user_cannot_list_requests(): void
    {
        [$org] = $this->brokerIn();
        $external = User::factory()->inOrganization($org)->external()->create();

        Sanctum::actingAs($external);

        $this->getJson('/api/v1/requests')->assertStatus(403);
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    public function test_list_requests_includes_applicant_message_count(): void
    {
        [$org, $broker] = $this->brokerIn();
        $documentRequest = DocumentRequest::factory()
            ->for($org)
            ->create([
                'assigned_broker_id' => $broker->id,
                'created_by_id' => $broker->id,
                'state' => Sent::class,
            ]);
        $documentRequest->comments()->create([
            'kind' => Comment::KIND_PORTAL,
            'body' => 'Hello from the portal',
            'user_id' => null,
        ]);

        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/requests')
            ->assertOk()
            ->assertJsonPath('data.items.0.applicant_message_count', 1);
    }

    public function test_applicant_message_count_resets_after_viewing_activity(): void
    {
        [$org, $broker] = $this->brokerIn();
        $documentRequest = DocumentRequest::factory()
            ->for($org)
            ->create([
                'assigned_broker_id' => $broker->id,
                'created_by_id' => $broker->id,
                'state' => Sent::class,
            ]);
        $documentRequest->comments()->create([
            'kind' => Comment::KIND_PORTAL,
            'body' => 'First applicant update',
            'user_id' => null,
        ]);
        $documentRequest->comments()->create([
            'kind' => Comment::KIND_PORTAL,
            'body' => 'Second applicant update',
            'user_id' => null,
        ]);

        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/requests')
            ->assertOk()
            ->assertJsonPath('data.items.0.applicant_message_count', 2);

        $this->getJson("/api/v1/requests/{$documentRequest->uuid}/comments?kind=portal")
            ->assertOk();

        $this->getJson('/api/v1/requests')
            ->assertOk()
            ->assertJsonPath('data.items.0.applicant_message_count', 0);
    }

    private function brokerIn(): array
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        return [$org, $broker];
    }

    private function futureDueAtIso(): string
    {
        return now()->addDays(10)->toIso8601String();
    }
}
