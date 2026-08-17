<?php

namespace App\Mail\Requests;

use App\Models\DocumentRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class RequestCompletedMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    public function __construct(
        public DocumentRequest $request,
    ) {
        $this->request = $request;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "All documents complete — {$this->request->primary_applicant_name}",
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.requests.request-completed',
        );
    }
}
