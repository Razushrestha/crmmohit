<?php

namespace Tests\Feature\Portal;

use App\Actions\Documents\ReviewDocument;
use App\Actions\Requests\ResendRequestInvitation;
use App\Actions\Requests\TransitionRequestState;
use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\Draft;
use App\Domain\Requests\States\Sent;
use App\Jobs\DispatchPortalReminders;
use App\Mail\Requests\DocumentRejectedMail;
use App\Mail\Requests\RequestInvitationMail;
use App\Mail\Requests\RequestReminderMail;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\Template;
use App\Models\User;
use App\Services\Portal\PortalTokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PortalNotificationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_transitioning_to_sent_queues_invitation_email(): void
    {
        Mail::fake();

        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Draft::class,
            'primary_applicant_email' => 'jane@example.test',
        ]);

        Document::factory()->create([
            'request_id' => $request->id,
            'name' => 'Tax return (latest year)',
            'is_required' => true,
        ]);

        app(TransitionRequestState::class)->execute(
            actor: $broker,
            request: $request,
            target: 'sent',
            confirmSend: true,
        );

        // MarkSent defers `RequestSent` via `defer()` until after the transition returns.
        app(DeferredCallbackCollection::class)->invoke();
        $this->app->terminate();

        Mail::assertSent(RequestInvitationMail::class, function (RequestInvitationMail $mail) {
            if (! $mail->hasTo('jane@example.test')) {
                return false;
            }
            $html = $mail->render();

            return str_contains($html, 'Tax return (latest year)')
                && str_contains($html, 'Documents requested');
        });
    }

    public function test_resend_invitation_action_queues_invitation_again(): void
    {
        Mail::fake();

        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Sent::class,
            'primary_applicant_email' => 'jane@example.test',
        ]);

        app(ResendRequestInvitation::class)->execute($request);

        $this->app->terminate();

        Mail::assertSent(RequestInvitationMail::class, function (RequestInvitationMail $mail) {
            return $mail->hasTo('jane@example.test');
        });
    }

    public function test_rejecting_document_queues_rejection_email(): void
    {
        Mail::fake();

        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => AwaitingReview::class,
            'primary_applicant_email' => 'jane@example.test',
        ]);

        $document = Document::factory()->create([
            'request_id' => $request->id,
            'status' => Document::STATUS_SUBMITTED,
        ]);

        app(ReviewDocument::class)->execute(
            actor: $broker,
            document: $document,
            decision: ReviewDocument::DECISION_REJECTED,
            reason: 'Please provide last two payslips.',
        );

        $this->app->terminate();

        Mail::assertQueued(DocumentRejectedMail::class, function (DocumentRejectedMail $mail) use ($document) {
            return $mail->hasTo('jane@example.test')
                && $mail->document->id === $document->id
                && $mail->rejectReason === 'Please provide last two payslips.';
        });
    }

    public function test_reminder_job_sends_reminder_for_matching_offset(): void
    {
        Mail::fake();

        [$org, $broker] = $this->brokerIn();
        $template = Template::factory()->for($org)->create([
            'reminder_schedule' => [3, 7],
        ]);

        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'template_id' => $template->id,
            'state' => Sent::class,
            'sent_at' => now()->subDays(3)->startOfDay(),
            'primary_applicant_email' => 'jane@example.test',
        ]);
        Document::factory()->create([
            'request_id' => $request->id,
            'is_required' => true,
            'status' => Document::STATUS_REQUESTED,
        ]);

        (new DispatchPortalReminders)->handle(app(PortalTokenService::class));

        Mail::assertQueued(RequestReminderMail::class, fn (RequestReminderMail $mail) => $mail->dayOffset === 3 && $mail->hasTo('jane@example.test'));

        // Second run must not re-send the 3-day reminder.
        (new DispatchPortalReminders)->handle(app(PortalTokenService::class));
        Mail::assertQueued(RequestReminderMail::class, 1);
    }

    public function test_reminder_job_skips_completed_requests(): void
    {
        Mail::fake();

        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => 'completed',
            'sent_at' => now()->subDays(5),
        ]);

        (new DispatchPortalReminders)->handle(app(PortalTokenService::class));

        Mail::assertNothingQueued();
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
