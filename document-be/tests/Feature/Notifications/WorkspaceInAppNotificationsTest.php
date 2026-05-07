<?php

namespace Tests\Feature\Notifications;

use App\Actions\Documents\ReviewDocument;
use App\Actions\Requests\TransitionRequestState;
use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\Draft;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use App\Notifications\WorkspaceActivityNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class WorkspaceInAppNotificationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_sending_request_notifies_creator_excluding_sender(): void
    {
        Notification::fake();

        [$org, $sender] = $this->brokerPair();
        $creator = User::factory()->inOrganization($org)->create();
        $creator->assignRole(UserRole::Broker->value);

        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $sender->id,
            'created_by_id' => $creator->id,
            'state' => Draft::class,
            'primary_applicant_email' => 'jane@example.test',
        ]);

        Document::factory()->create([
            'request_id' => $request->id,
            'is_required' => true,
        ]);

        app(TransitionRequestState::class)->execute(
            $sender,
            $request->fresh(),
            'sent',
            confirmSend: true,
        );

        Notification::assertSentTo($creator, WorkspaceActivityNotification::class);
        Notification::assertNotSentTo($sender, WorkspaceActivityNotification::class);
    }

    public function test_review_rejection_notifies_other_stakeholder(): void
    {
        Notification::fake();

        [$org, $reviewer] = $this->brokerPair();
        $creator = User::factory()->inOrganization($org)->create();
        $creator->assignRole(UserRole::Broker->value);

        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $reviewer->id,
            'created_by_id' => $creator->id,
            'state' => AwaitingReview::class,
            'primary_applicant_email' => 'jane@example.test',
        ]);

        $document = Document::factory()->create([
            'request_id' => $request->id,
            'status' => Document::STATUS_SUBMITTED,
        ]);

        app(ReviewDocument::class)->execute(
            $reviewer,
            $document,
            ReviewDocument::DECISION_REJECTED,
            'Poor image quality.',
        );

        Notification::assertSentTo($creator, WorkspaceActivityNotification::class);
        Notification::assertNotSentTo($reviewer, WorkspaceActivityNotification::class);
    }

    public function test_notifications_payload_includes_link_path_and_unread_total(): void
    {
        [, $user] = $this->brokerPair();

        $payload = [
            'type' => 'document_uploaded',
            'ui_kind' => 'info',
            'title' => 'Document uploaded',
            'message' => 'Applicant uploaded Bank Statement.',
            'request_id' => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
            'document_uuid' => 'bbbbbbbb-cccc-dddd-eeee-ffffffffffff',
            'comment_id' => null,
            'entity_type' => 'document',
            'entity_id' => 'bbbbbbbb-cccc-dddd-eeee-ffffffffffff',
            'link_path' => '/requests/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee?document=bbbbbbbb-cccc-dddd-eeee-ffffffffffff',
            'client_name' => 'Jane',
            'actor_name' => null,
            'dedupe_key' => null,
        ];

        $user->notify(new WorkspaceActivityNotification($payload));

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/me/notifications?per_page=10');

        $response->assertOk();
        $response->assertJsonPath('data.meta.unread_total', 1);
        $response->assertJsonPath('data.items.0.link_path', '/requests/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee?document=bbbbbbbb-cccc-dddd-eeee-ffffffffffff');
        $response->assertJsonPath('data.items.0.read', false);
    }

    public function test_mark_all_notifications_read(): void
    {
        [, $user] = $this->brokerPair();

        $minimal = [
            'type' => 'request_sent',
            'ui_kind' => 'info',
            'title' => 'Request sent',
            'message' => 'Test',
            'request_id' => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
            'document_uuid' => null,
            'comment_id' => null,
            'entity_type' => 'request',
            'entity_id' => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
            'link_path' => '/requests/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
            'client_name' => null,
            'actor_name' => null,
            'dedupe_key' => null,
        ];

        $user->notify(new WorkspaceActivityNotification($minimal));
        $user->notify(new WorkspaceActivityNotification($minimal));

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/me/notifications/read-all')->assertOk();

        $this->assertSame(0, $user->unreadNotifications()->count());
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    private function brokerPair(): array
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        return [$org, $broker];
    }
}
