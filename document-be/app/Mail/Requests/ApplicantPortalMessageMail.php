<?php

namespace App\Mail\Requests;

use App\Models\DocumentRequest;
use App\Models\User;
use App\Services\Portal\PortalTokenService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ApplicantPortalMessageMail extends Mailable implements ShouldQueue
{
    use Queueable;
    use SerializesModels;

    public string $magicLink;

    public function __construct(
        public DocumentRequest $request,
        public User $actor,
        public string $messageBody,
    ) {
        $tokens = app(PortalTokenService::class);
        $this->magicLink = $tokens->magicLink($request);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'You have a new message from your SmartDocs team',
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.requests.applicant-portal-message',
        );
    }
}
