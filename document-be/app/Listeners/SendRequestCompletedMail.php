<?php

namespace App\Listeners;

use App\Events\RequestCompleted;
use App\Mail\Requests\RequestCompletedMail;
use App\Models\DocumentRequest;
use App\Support\Http\DeferAfterResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendRequestCompletedMail
{
    public function handle(RequestCompleted $event): void
    {
        $requestId = $event->request->getKey();

        DeferAfterResponse::dispatch(function () use ($requestId) {
            $request = DocumentRequest::query()
                ->with(['assignedBroker', 'creator', 'organization'])
                ->find($requestId);
            if ($request === null) {
                return;
            }

            $to = $request->assignedBroker?->email
                ?? $request->creator?->email;

            if (empty($to)) {
                Log::info('request.completed_mail.skipped_no_recipient', [
                    'request_id' => $request->id,
                ]);

                return;
            }

            $mail = Mail::to($to);
            $internalRecipient = $request->assignedBroker ?? $request->creator;
            if ($internalRecipient !== null) {
                $bcc = $internalRecipient->bccContactEmailForNotifications();
                if ($bcc !== null) {
                    $mail->bcc($bcc);
                }
            }
            $mail->send(new RequestCompletedMail($request));
        });
    }
}
