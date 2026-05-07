<?php

namespace App\Actions\Requests;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Mail\Requests\RequestInvitationMail;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use App\Services\Portal\PortalTokenService;
use App\Support\Http\DeferAfterResponse;
use Illuminate\Support\Facades\Mail;
use InvalidArgumentException;

/**
 * Re-sends the same invitation email the applicant would get on Draft → Sent.
 * Does not change state and does not fire {@see \App\Events\RequestSent} (so
 * optional SMS and other "first send" side effects are not duplicated).
 */
class ResendRequestInvitation
{
    public function __construct(
        private readonly PortalTokenService $tokens,
        private readonly AuditLogger $auditLogger,
    ) {}

    public function execute(DocumentRequest $request, ?User $actor = null): void
    {
        if ((string) $request->state === 'draft') {
            throw new InvalidArgumentException('Send the request first; the invitation is only available after the request is no longer a draft.');
        }

        if (empty($request->primary_applicant_email)) {
            throw new InvalidArgumentException('Set a primary applicant email before resending the invitation.');
        }

        $id = $request->id;
        $tokens = $this->tokens;

        $this->auditLogger->log(
            AuditAction::RequestInvitationResent,
            $actor,
            ActorType::User,
            'request',
            (string) $request->uuid,
            null,
            null,
            [
                'request_state' => (string) $request->state,
                'primary_applicant_email' => (string) $request->primary_applicant_email,
                'request_uuid' => (string) $request->uuid,
            ],
            (int) $request->organization_id,
        );

        DeferAfterResponse::dispatch(function () use ($id, $tokens) {
            $fresh = DocumentRequest::query()
                ->with(['organization', 'documents'])
                ->find($id);
            if ($fresh === null || empty($fresh->primary_applicant_email)) {
                return;
            }

            Mail::to($fresh->primary_applicant_email)
                ->send(new RequestInvitationMail($fresh, $tokens));
        });
    }
}
