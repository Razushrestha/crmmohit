<?php

namespace App\Actions\Requests;

use App\Domain\Enums\AuditAction;
use App\Mail\Requests\RequestReminderMail;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use App\Services\Portal\PortalTokenService;
use App\Services\Portal\TwilioDirectSms;
use InvalidArgumentException;
use Illuminate\Support\Facades\Mail;

class SendRequestReminder
{
    public function __construct(
        private readonly PortalTokenService $tokens,
        private readonly TwilioDirectSms $twilio,
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * @param  list<string>  $channels
     */
    public function execute(DocumentRequest $request, User $actor, array $channels): void
    {
        if ((string) $request->state === 'draft') {
            throw new InvalidArgumentException('Send the request first before sending reminders.');
        }

        $normalized = array_values(array_unique(array_filter(array_map(
            static fn ($v): string => strtolower((string) $v),
            $channels
        ), static fn ($v): bool => in_array($v, ['email', 'sms'], true))));

        if ($normalized === []) {
            throw new InvalidArgumentException('Pick at least one reminder channel.');
        }

        if (in_array('email', $normalized, true) && ! empty($request->primary_applicant_email)) {
            Mail::to($request->primary_applicant_email)
                ->send(new RequestReminderMail($request, 0, $this->tokens));
        }

        if (in_array('sms', $normalized, true) && ! empty($request->primary_applicant_phone)) {
            $request->loadMissing('organization');
            $url = $this->tokens->magicLink($request);
            $name = $request->primary_applicant_name;
            $this->twilio->send(
                (string) $request->primary_applicant_phone,
                "Reminder for {$name}: please upload your requested documents here {$url}",
                $request->organization
            );
        }

        $this->auditLogger->log(
            AuditAction::RequestReminderSent,
            actor: $actor,
            entityType: 'request',
            entityId: (string) $request->uuid,
            metadata: [
                'channels' => $normalized,
                'request_uuid' => (string) $request->uuid,
            ],
        );
    }
}
