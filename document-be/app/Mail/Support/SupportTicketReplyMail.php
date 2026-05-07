<?php

namespace App\Mail\Support;

use App\Models\SupportTicket;
use App\Models\SupportTicketMessage;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SupportTicketReplyMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    public function __construct(
        public readonly SupportTicket $ticket,
        public readonly SupportTicketMessage $message,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'New support response for your ticket',
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.support.ticket-replied',
            with: [
                'ticket' => $this->ticket,
                'message' => $this->message,
            ],
        );
    }
}

