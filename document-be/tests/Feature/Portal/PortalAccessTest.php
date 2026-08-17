<?php

namespace Tests\Feature\Portal;

use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\Sent;
use App\Models\Comment;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use App\Mail\PortalOtpMail;
use App\Services\Portal\PortalTokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PortalAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_portal_show_requires_token(): void
    {
        $request = $this->sentRequest();

        $this->getJson("/api/v1/portal/requests/{$request->uuid}")
            ->assertStatus(401)
            ->assertJsonPath('error.code', 'portal_unauthorized');
    }

    public function test_portal_show_rejects_tampered_token(): void
    {
        $request = $this->sentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $tampered = substr($token, 0, -4).'zzzz';

        $this->getJson("/api/v1/portal/requests/{$request->uuid}?token={$tampered}")
            ->assertStatus(401);
    }

    public function test_portal_show_keeps_sent_while_portal_locked(): void
    {
        $request = $this->sentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $this->getJson("/api/v1/portal/requests/{$request->uuid}?token={$token}")
            ->assertOk()
            ->assertJsonPath('data.state.value', 'sent')
            ->assertJsonPath('data.id', $request->uuid)
            ->assertJsonPath('data.portal.unlocked', false)
            ->assertJsonPath('data.portal.document_actions_blocked_by_due_date', false)
            ->assertJsonPath('data.portal.next_step', 'otp')
            ->assertJsonCount(0, 'data.documents');
    }

    public function test_portal_show_advances_sent_to_viewed_after_portal_unlock(): void
    {
        $request = $this->unlockedSentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $this->getJson("/api/v1/portal/requests/{$request->uuid}?token={$token}")
            ->assertOk()
            ->assertJsonPath('data.state.value', 'viewed')
            ->assertJsonPath('data.id', $request->uuid)
            ->assertJsonPath('data.portal.unlocked', true)
            ->assertJsonCount(1, 'data.documents');
    }

    public function test_portal_show_staff_token_unlocks_read_only_and_keeps_sent_state(): void
    {
        $request = $this->sentRequest();
        $token = app(PortalTokenService::class)->issueStaffPreview($request)->token;

        $this->getJson("/api/v1/portal/requests/{$request->uuid}?token={$token}")
            ->assertOk()
            ->assertJsonPath('data.state.value', 'sent')
            ->assertJsonPath('data.id', $request->uuid)
            ->assertJsonPath('data.portal.unlocked', true)
            ->assertJsonPath('data.portal.next_step', null)
            ->assertJsonCount(1, 'data.documents');
    }

    public function test_portal_staff_token_cannot_start_otp(): void
    {
        $request = $this->sentRequest();
        $token = app(PortalTokenService::class)->issueStaffPreview($request)->token;

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/access/otp",
            [
                'channel' => 'email',
                'value' => 'jane@example.test',
            ],
            [
                'Authorization' => 'Portal '.$token,
            ],
        )
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'portal_staff_preview_read_only');
    }

    public function test_portal_staff_token_cannot_post_mutations(): void
    {
        $request = $this->unlockedSentRequest();
        $token = app(PortalTokenService::class)->issueStaffPreview($request)->token;
        $document = $request->documents()->sole();

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$document->uuid}/unavailable",
            [],
            ['Authorization' => 'Portal '.$token],
        )
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'portal_staff_preview_read_only');
    }

    public function test_portal_show_does_not_leak_internal_fields(): void
    {
        $request = $this->sentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $response = $this->getJson("/api/v1/portal/requests/{$request->uuid}?token={$token}");

        $response->assertOk()
            ->assertJsonMissingPath('data.notes')
            ->assertJsonMissingPath('data.assigned_broker')
            ->assertJsonMissingPath('data.secondary_applicant');
    }

    public function test_portal_rejects_archived_request(): void
    {
        $request = $this->sentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $request->forceFill(['state' => 'archived'])->save();

        $this->getJson("/api/v1/portal/requests/{$request->uuid}?token={$token}")
            ->assertStatus(401);
    }

    public function test_portal_access_otp_sends_code(): void
    {
        Mail::fake();

        $request = $this->sentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/access/otp",
            [
                'channel' => 'email',
                'value' => 'jane@example.test',
            ],
            [
                'Authorization' => 'Portal '.$token,
            ],
        )
            ->assertOk()
            ->assertJsonPath('data.sent', true)
            ->assertJsonPath('data.expires_in_seconds', (int) config('smartdocs.otp.expiry_seconds', 600));

        Mail::assertSent(PortalOtpMail::class);
    }

    public function test_portal_access_otp_sends_code_without_typed_value(): void
    {
        Mail::fake();

        $request = $this->sentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/access/otp",
            [
                'channel' => 'email',
            ],
            [
                'Authorization' => 'Portal '.$token,
            ],
        )
            ->assertOk()
            ->assertJsonPath('data.sent', true);

        Mail::assertSent(PortalOtpMail::class);
    }

    /**
     * SMS must return 200 when the channel matches the phone on file, even if no SMS
     * provider is configured (log-only path) — the messaging stack must not fatally error.
     */
    public function test_portal_access_otp_sms_succeeds_in_log_only_mode(): void
    {
        $request = $this->sentRequest();
        $request->forceFill(['primary_applicant_phone' => '+61400111222'])->save();
        $request = $request->fresh();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/access/otp",
            [
                'channel' => 'sms',
                'value' => '61400111222',
            ],
            [
                'Authorization' => 'Portal '.$token,
            ],
        )
            ->assertOk()
            ->assertJsonPath('data.sent', true);
    }

    public function test_portal_marks_document_unavailable(): void
    {
        $request = $this->unlockedSentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;
        $document = $request->documents()->sole();

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$document->uuid}/unavailable",
            [],
            ['Authorization' => 'Portal '.$token],
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'not_applicable')
            ->assertJsonMissingPath('data.active_file');

        $this->assertSame(Document::STATUS_NOT_APPLICABLE, $document->fresh()->status);
    }

    public function test_portal_applicant_comment_is_stored(): void
    {
        $request = $this->unlockedSentRequest();
        $token = app(PortalTokenService::class)->issue($request)->token;

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/comments",
            ['body' => 'I can upload the payslip next week.'],
            ['Authorization' => 'Portal '.$token],
        )
            ->assertStatus(201)
            ->assertJsonPath('data.kind', Comment::KIND_PORTAL)
            ->assertJsonPath('data.body', 'I can upload the payslip next week.');

        $this->assertDatabaseHas('comments', [
            'request_id' => $request->id,
            'kind' => Comment::KIND_PORTAL,
            'user_id' => null,
        ]);
    }

    /**
     * Build a request in `Sent` state with one required document + a broker.
     */
    private function sentRequest(): DocumentRequest
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Sent::class,
            'sent_at' => now(),
            'primary_applicant_email' => 'jane@example.test',
        ]);

        Document::factory()->create([
            'request_id' => $request->id,
            'name' => 'Payslip',
            'is_required' => true,
            'status' => Document::STATUS_REQUESTED,
        ]);

        return $request->fresh();
    }

    /**
     * OTP + legal consent complete — same as {@see sentRequest()} but portal-unlocked.
     */
    private function unlockedSentRequest(): DocumentRequest
    {
        $request = $this->sentRequest();
        $now = now();
        $request->forceFill([
            'portal_identity_verified_at' => $now,
            'portal_terms_accepted_at' => $now,
            'portal_privacy_accepted_at' => $now,
        ])->save();

        return $request->fresh();
    }
}
