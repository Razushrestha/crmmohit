<?php

namespace App\Listeners;

use App\Events\SupportTicketCompleted;
use App\Mail\Support\SupportTicketCompletedMail;
use App\Models\SupportTicket;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendSupportTicketCompletedMail
{
    public function handle(SupportTicketCompleted $event): void
    {
        $ticket = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->with(['organization', 'reporter'])
            ->find($event->ticket->getKey());

        if ($ticket === null || empty($ticket->reporter?->email)) {
            Log::warning('support.ticket.completed.notify_skipped_missing_email', [
                'ticket_id' => $event->ticket->getKey(),
            ]);

            return;
        }

        Mail::to($ticket->reporter->email)->send(new SupportTicketCompletedMail($ticket));
    }
}
