<?php

namespace Tests\Feature\Requests;

use App\Domain\Enums\UserRole;
use App\Mail\Requests\ApplicantPortalMessageMail;
use App\Models\Comment;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use App\Notifications\CommentMentionedNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CommentTest extends TestCase
{
    use RefreshDatabase;

    public function test_broker_can_comment_on_request(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();

        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/requests/{$request->uuid}/comments", [
            'body' => 'Please re-upload a clearer photo of your driver licence.',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.kind', Comment::KIND_COMMENT);

        $this->assertDatabaseCount('comments', 1);
        $this->assertDatabaseHas('audit_logs', ['action' => 'comment.created']);
    }

    public function test_broker_can_scope_comment_to_a_document(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create(['request_id' => $request->id]);

        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/requests/{$request->uuid}/comments", [
            'body' => 'Quality issue here.',
            'document_uuid' => $document->uuid,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.document_id', $document->uuid);
    }

    public function test_comment_list_returns_system_and_human_entries(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();

        $request->comments()->create([
            'user_id' => $broker->id,
            'kind' => Comment::KIND_COMMENT,
            'body' => 'human note',
        ]);
        $request->comments()->create([
            'kind' => Comment::KIND_SYSTEM,
            'body' => 'system: state changed to sent',
        ]);

        Sanctum::actingAs($broker);

        $response = $this->getJson("/api/v1/requests/{$request->uuid}/comments");
        $response->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_mention_sends_notification_and_persists_mentions_meta(): void
    {
        [$org, $broker] = $this->brokerIn();
        $mentioned = User::factory()->inOrganization($org)->create([
            'name' => 'Megan Broker',
            'email' => 'megan@smartdocs.local',
        ]);
        $mentioned->assignRole(UserRole::Broker->value);
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();

        Notification::fake();
        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/requests/{$request->uuid}/comments", [
            'body' => 'FYI @megan please review this client update.',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.meta.mentions.0.email', 'megan@smartdocs.local');

        Notification::assertSentTo(
            [$mentioned],
            CommentMentionedNotification::class
        );
    }

    public function test_author_is_not_notified_when_self_mentioned(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();

        Notification::fake();
        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/requests/{$request->uuid}/comments", [
            'body' => 'Self mention should not notify @'.$broker->email,
        ])->assertStatus(201);

        Notification::assertNothingSent();
    }

    public function test_applicant_audience_comment_creates_portal_message_and_emails_applicant(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state([
                'assigned_broker_id' => $broker->id,
                'created_by_id' => $broker->id,
                'primary_applicant_email' => 'client@example.test',
            ])
            ->create();

        Mail::fake();
        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/requests/{$request->uuid}/comments", [
            'body' => 'Please check your portal, we requested one extra item.',
            'audience' => 'applicant',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.kind', Comment::KIND_PORTAL)
            ->assertJsonPath('data.meta.portal_direction', 'to_applicant');

        Mail::assertQueued(ApplicantPortalMessageMail::class, fn (ApplicantPortalMessageMail $mail) => $mail->hasTo('client@example.test'));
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
