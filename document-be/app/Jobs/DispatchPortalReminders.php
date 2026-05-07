<?php

namespace App\Jobs;

use App\Mail\Requests\RequestReminderMail;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Services\Portal\PortalTokenService;
use App\Services\Portal\TwilioDirectSms;
use App\Support\Templates\ReminderSchedule;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * Daily sweep over non-terminal, uncompleted requests. For each request we
 * compute the day-offset from `sent_at`, and if that offset is listed in the
 * template's `reminder_schedule` (or the portal default), we fire a single
 * reminder email. Idempotence is enforced via a lightweight marker in the
 * `reminders_sent` JSON column on the requests table (see migration below).
 *
 * The action is intentionally bounded: we look back at most 60 days so an
 * initial deploy against a large dataset can't DoS the mail queue.
 */
class DispatchPortalReminders implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries = 1;

    public function handle(PortalTokenService $tokens, ?TwilioDirectSms $twilio = null): void
    {
        $twilio ??= app(TwilioDirectSms::class);
        $activeStates = ['sent', 'viewed', 'in_progress', 'awaiting_review'];
        $now = Carbon::now();
        $floor = $now->copy()->subDays(60);

        DocumentRequest::query()
            ->whereIn('state', $activeStates)
            ->whereNotNull('sent_at')
            ->where('sent_at', '>=', $floor)
            ->with(['template', 'organization', 'creator'])
            ->chunkById(200, function ($requests) use ($tokens, $twilio, $now): void {
                foreach ($requests as $request) {
                    $this->processRequest($request, $tokens, $twilio, $now);
                }
            });
    }

    private function processRequest(DocumentRequest $request, PortalTokenService $tokens, TwilioDirectSms $twilio, Carbon $now): void
    {
        $schedule = $this->resolveSchedule($request);
        $channels = $this->resolveChannels($request);
        if (empty($schedule)) {
            return;
        }

        $sentAt = $request->sent_at;
        if ($sentAt === null) {
            return;
        }

        $elapsedDays = (int) $sentAt->diffInDays($now);

        $sentMarkers = $this->alreadySentOffsets($request);
        $escalationAfterDays = (int) ($request->escalation_after_days_override ?? 0);
        $escalationRecipient = (string) ($request->escalation_recipient_override ?? 'request_owner');

        foreach ($schedule as $offset) {
            $offset = (int) $offset;
            if ($offset <= 0) {
                continue;
            }
            if ($elapsedDays < $offset) {
                continue;
            }
            foreach ($channels as $channel) {
                $marker = "{$channel}:{$offset}";
                if (in_array($marker, $sentMarkers, true)) {
                    continue;
                }

                try {
                    if ($channel === 'email' && ! empty($request->primary_applicant_email)) {
                        Mail::to($request->primary_applicant_email)
                            ->send(new RequestReminderMail($request, $offset, $tokens));
                    }

                    if ($channel === 'sms' && ! empty($request->primary_applicant_phone)) {
                        $request->loadMissing('organization');
                        $url = $tokens->magicLink($request);
                        $name = $request->primary_applicant_name;
                        $twilio->send(
                            (string) $request->primary_applicant_phone,
                            "Reminder for {$name}: please upload your requested documents here {$url}",
                            $request->organization
                        );
                    }

                    $sentMarkers[] = $marker;
                    $request->forceFill([
                        'reminders_sent' => array_values(array_unique($sentMarkers)),
                    ])->save();
                } catch (\Throwable $e) {
                    Log::error('portal.reminder.dispatch_failed', [
                        'request_id' => $request->id,
                        'offset' => $offset,
                        'channel' => $channel,
                        'exception' => $e->getMessage(),
                    ]);
                }
            }
        }

        if ($escalationAfterDays > 0 && $elapsedDays >= $escalationAfterDays) {
            $this->dispatchEscalation($request, $tokens, $sentMarkers, $escalationAfterDays, $escalationRecipient);
        }
    }

    private function resolveSchedule(DocumentRequest $request): array
    {
        return ReminderSchedule::effective($request->reminder_schedule_override ?? $request->template?->reminder_schedule);
    }

    private function resolveChannels(DocumentRequest $request): array
    {
        return ReminderSchedule::effectiveChannels($request->reminder_channels_override ?? $request->template?->reminder_channels);
    }

    /**
     * @param array<string> $sentMarkers
     */
    private function dispatchEscalation(
        DocumentRequest $request,
        PortalTokenService $tokens,
        array &$sentMarkers,
        int $escalationAfterDays,
        string $escalationRecipient,
    ): void {
        $marker = "escalation:{$escalationAfterDays}";
        if (in_array($marker, $sentMarkers, true)) {
            return;
        }

        $toEmail = $this->resolveEscalationRecipientEmail($request, $escalationRecipient);
        if (! $toEmail) {
            return;
        }

        try {
            $portalUrl = $tokens->magicLink($request);
            $applicant = $request->primary_applicant_name ?: 'Applicant';
            $reference = $request->uuid;
            $templateName = $request->template_name ?: 'Manual template';
            $subject = "Escalation: request {$reference} needs attention";

            Mail::raw(
                "Escalation triggered after {$escalationAfterDays} days.\n\n"
                ."Applicant: {$applicant}\n"
                ."Template: {$templateName}\n"
                ."Request: {$reference}\n"
                ."Portal link: {$portalUrl}\n",
                static function ($message) use ($toEmail, $subject): void {
                    $message->to($toEmail)->subject($subject);
                }
            );

            $sentMarkers[] = $marker;
            $request->forceFill([
                'reminders_sent' => array_values(array_unique($sentMarkers)),
            ])->save();
        } catch (\Throwable $e) {
            Log::error('portal.escalation.dispatch_failed', [
                'request_id' => $request->id,
                'after_days' => $escalationAfterDays,
                'recipient' => $escalationRecipient,
                'exception' => $e->getMessage(),
            ]);
        }
    }

    private function resolveEscalationRecipientEmail(DocumentRequest $request, string $recipient): ?string
    {
        if ($recipient === 'request_owner') {
            return $request->creator?->email;
        }

        if ($recipient === 'admin') {
            return User::query()
                ->where('organization_id', $request->organization_id)
                ->whereHas('roles', static fn ($q) => $q->where('name', 'admin'))
                ->orderBy('id')
                ->value('email');
        }

        return null;
    }

    /** @return array<int> */
    private function alreadySentOffsets(DocumentRequest $request): array
    {
        $raw = $request->reminders_sent;
        if (! is_array($raw)) {
            return [];
        }

        return array_values(array_map(static function ($v) {
            if (is_numeric($v)) {
                return 'email:'.(int) $v;
            }

            return (string) $v;
        }, $raw));
    }
}
