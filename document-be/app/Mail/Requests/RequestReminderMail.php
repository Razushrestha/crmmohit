<?php

namespace App\Mail\Requests;

use App\Models\DocumentRequest;
use App\Services\Portal\PortalTokenService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Periodic nudge to the applicant when documents are still outstanding.
 * Fired by the scheduler based on the template's reminder schedule.
 */
class RequestReminderMail extends Mailable implements ShouldQueue
{
    use Queueable;
    use SerializesModels;

    public string $magicLink;

    public string $applicantName;

    public string $organizationName;

    public string $templateName;

    public int $outstandingDocs;

    public ?string $dueAt;

    public int $dayOffset;

    public function __construct(
        public DocumentRequest $request,
        int $dayOffset,
        PortalTokenService $tokens,
    ) {
        $this->magicLink = $tokens->magicLink($request);
        $this->applicantName = (string) $request->primary_applicant_name;
        $brandTitle = trim((string) data_get($request->organization?->settings, 'branding.title_text', ''));
        $fallbackOrgName = trim((string) optional($request->organization)->name);
        $this->organizationName = $brandTitle !== '' ? $brandTitle : ($fallbackOrgName !== '' ? $fallbackOrgName : 'Your team');
        $this->templateName = (string) $request->template_name;
        $this->dayOffset = $dayOffset;
        $this->outstandingDocs = $request->documents()
            ->where('is_required', true)
            ->whereIn('status', ['requested', 'rejected'])
            ->count();
        $this->dueAt = optional($request->due_at)->translatedFormat('l, F jS');
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            to: [$this->request->primary_applicant_email],
            subject: sprintf('Reminder: documents still needed for %s', $this->templateName),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.requests.reminder',
        );
    }
}
