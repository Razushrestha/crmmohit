<?php

namespace App\Listeners;

use App\Events\SupportTicketRepliedByPlatform;
use App\Mail\Support\SupportTicketReplyMail;
use App\Models\SupportTicket;
use App\Models\SupportTicketMessage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendSupportTicketReplyMail
{
    public function handle(SupportTicketRepliedByPlatform $event): void
    {
        $ticket = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->with(['organization', 'reporter'])
            ->find($event->ticket->getKey());

        if ($ticket === null || empty($ticket->reporter?->email)) {
            Log::warning('support.ticket.reply.notify_skipped_missing_email', [
                'ticket_id' => $event->ticket->getKey(),
            ]);

            return;
        }

        $message = SupportTicketMessage::query()
            ->withoutGlobalScope('organization')
            ->with('author')
            ->find($event->message->getKey());

        if ($message === null) {
            Log::warning('support.ticket.reply.notify_skipped_missing_message', [
                'ticket_id' => $event->ticket->getKey(),
                'message_id' => $event->message->getKey(),
            ]);

            return;
        }

        Mail::to($ticket->reporter->email)->send(new SupportTicketReplyMail($ticket, $message));
    }
}

