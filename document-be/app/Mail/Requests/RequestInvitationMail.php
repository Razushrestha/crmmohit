<?php

namespace App\Mail\Requests;

use App\Listeners\SendRequestInvitationMail;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Services\Portal\PortalTokenService;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Sent to the applicant when a broker transitions a request from Draft → Sent.
 * Carries the signed magic-link they'll use for the entire workflow.
 *
 * This mailable is *not* queued: {@see SendRequestInvitationMail} is already
 * `ShouldQueue`, and `Mail::send()` would otherwise queue the mailable a second
 * time (Laravel’s `ShouldQueue` on a mailable makes `send()` call `queue()`),
 * which doubled queue hops and was easy to misconfigure.
 */
class RequestInvitationMail extends Mailable
{
    use SerializesModels;

    public string $magicLink;

    public string $applicantName;

    public string $organizationName;

    public string $templateName;

    public ?string $dueAt;

    /**
     * @var list<array{name: string, is_required: bool, description: ?string, category: ?string}>
     */
    public array $documentLineItems;

    public int $documentCount;

    public string $productName;

    public ?string $supportEmail;

    public function __construct(
        public DocumentRequest $request,
        PortalTokenService $tokens,
    ) {
        $request->loadMissing('organization');
        $this->magicLink = $tokens->magicLink($request);
        $this->applicantName = (string) $request->primary_applicant_name;
        $brandTitle = trim((string) data_get($request->organization?->settings, 'branding.title_text', ''));
        $fallbackOrgName = trim((string) optional($request->organization)->name);
        $this->organizationName = $brandTitle !== '' ? $brandTitle : ($fallbackOrgName !== '' ? $fallbackOrgName : 'Your team');
        $this->templateName = (string) $request->template_name;
        $this->dueAt = $request->due_at?->format('D j M Y');
        $this->productName = (string) config('app.name', 'SmartDocs');
        $support = config('mail.support_address');
        $this->supportEmail = is_string($support) && $support !== '' ? $support : null;
        $this->documentLineItems = $request->documents()
            ->orderBy('position')
            ->get()
            ->map(static function (Document $doc): array {
                return [
                    'name' => (string) $doc->name,
                    'is_required' => (bool) $doc->is_required,
                    'description' => $doc->description !== null && $doc->description !== '' ? (string) $doc->description : null,
                    'category' => $doc->category !== null && $doc->category !== '' ? (string) $doc->category : null,
                ];
            })
            ->values()
            ->all();
        $this->documentCount = count($this->documentLineItems);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            to: [$this->request->primary_applicant_email],
            subject: sprintf('Documents requested for %s', $this->templateName),
        );
    }

    public function content(): Content
    {
        $template = (string) data_get($this->request->organization?->settings, 'email.invitation_template', 'classic');

        $view = match ($template) {
            'modern' => 'mail.requests.invitation-modern',
            'regular' => 'mail.requests.invitation-regular',
            default => 'mail.requests.invitation',
        };

        $textView = match ($template) {
            'regular' => 'mail.requests.invitation-text-regular',
            'modern' => 'mail.requests.invitation-text-modern',
            default => 'mail.requests.invitation-text',
        };

        return new Content(
            view: $view,
            text: $textView,
        );
    }
}
