<?php

namespace App\Mail\Requests;

use App\Models\Document;
use App\Services\Portal\PortalTokenService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Notifies the applicant when a broker rejects an uploaded document so they
 * can take corrective action (read reason, upload replacement).
 */
class DocumentRejectedMail extends Mailable implements ShouldQueue
{
    use Queueable;
    use SerializesModels;

    public string $magicLink;

    public string $applicantName;

    public string $documentName;

    public ?string $rejectReason;

    public function __construct(
        public Document $document,
        PortalTokenService $tokens,
    ) {
        $this->magicLink = $tokens->magicLink($document->request);
        $this->applicantName = (string) $document->request->primary_applicant_name;
        $this->documentName = (string) $document->name;
        $this->rejectReason = $document->reject_reason;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            to: [$this->document->request->primary_applicant_email],
            subject: sprintf('Action needed: %s was rejected', $this->documentName),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.requests.document-rejected',
        );
    }
}
