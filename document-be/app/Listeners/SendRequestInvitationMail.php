<?php

namespace App\Listeners;

use App\Events\RequestSent;
use App\Mail\Requests\RequestInvitationMail;
use App\Models\DocumentRequest;
use App\Services\Portal\PortalTokenService;
use App\Support\Http\DeferAfterResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendRequestInvitationMail
{
    public function __construct(private readonly PortalTokenService $tokens) {}

    public function handle(RequestSent $event): void
    {
        $requestId = $event->request->getKey();
        $tokens = $this->tokens;

        DeferAfterResponse::dispatch(function () use ($requestId, $tokens) {
            $request = DocumentRequest::query()
                ->with(['organization', 'documents'])
                ->find($requestId);
            if ($request === null || empty($request->primary_applicant_email)) {
                Log::warning('request.invitation.skipped_missing_email', [
                    'request_id' => $requestId,
                ]);

                return;
            }

            Mail::to($request->primary_applicant_email)
                ->send(new RequestInvitationMail($request, $tokens));
        });
    }
}
