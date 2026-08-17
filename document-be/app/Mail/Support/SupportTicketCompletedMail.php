<?php

namespace App\Mail\Support;

use App\Models\SupportTicket;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SupportTicketCompletedMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    public function __construct(public readonly SupportTicket $ticket) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Your support ticket has been resolved',
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.support.ticket-completed',
            with: [
                'ticket' => $this->ticket,
            ],
        );
    }
}
