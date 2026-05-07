<?php

namespace App\Listeners;

use App\Events\RequestSent;
use App\Models\DocumentRequest;
use App\Services\Portal\PortalTokenService;
use App\Services\Portal\TwilioDirectSms;
use App\Support\Http\DeferAfterResponse;
use App\Support\Portal\RequestInvitationSmsText;
use Illuminate\Support\Facades\Log;

/**
 * Optional SMS with the same portal link as the invitation email.
 * Requires Twilio (same as OTP) and `PORTAL_SMS_ON_REQUEST_SENT=true`.
 */
class SendRequestInvitationSms
{
    public function __construct(
        private readonly PortalTokenService $tokens,
        private readonly TwilioDirectSms $twilio,
    ) {}

    public function handle(RequestSent $event): void
    {
        if (! (bool) config('portal.sms_on_request_sent', false)) {
            return;
        }

        $requestId = $event->request->getKey();
        $tokens = $this->tokens;
        $twilio = $this->twilio;

        DeferAfterResponse::dispatch(function () use ($requestId, $tokens, $twilio) {
            $request = DocumentRequest::query()->find($requestId);
            if ($request === null) {
                return;
            }

            $request->loadMissing('organization');

            $phone = $request->primary_applicant_phone;
            if (empty($phone) || $phone === 'null') {
                return;
            }

            $url = $tokens->magicLink($request);
            $template = (string) data_get($request->organization?->settings, 'sms.invitation_template', RequestInvitationSmsText::TEMPLATE_STANDARD);
            if (! in_array($template, [RequestInvitationSmsText::TEMPLATE_SHORT, RequestInvitationSmsText::TEMPLATE_STANDARD, RequestInvitationSmsText::TEMPLATE_DETAILED], true)) {
                $template = RequestInvitationSmsText::TEMPLATE_STANDARD;
            }
            $brandTitle = trim((string) data_get($request->organization?->settings, 'branding.title_text', ''));
            $fallbackOrgName = trim((string) optional($request->organization)->name);
            $orgName = $brandTitle !== '' ? $brandTitle : $fallbackOrgName;
            $body = RequestInvitationSmsText::build(
                $template,
                (string) $request->primary_applicant_name,
                $orgName,
                (string) $request->template_name,
                $url,
            );

            if (! $twilio->isConfiguredFor($request->organization)) {
                Log::info('portal.sms.invitation.skipped_missing_twilio', [
                    'request_id' => $request->id,
                ]);

                return;
            }

            $twilio->send((string) $phone, $body, $request->organization);
        });
    }
}
