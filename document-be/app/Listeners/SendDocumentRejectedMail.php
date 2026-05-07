<?php

namespace App\Listeners;

use App\Events\DocumentRejected;
use App\Mail\Requests\DocumentRejectedMail;
use App\Models\Document;
use App\Services\Portal\PortalTokenService;
use App\Support\Http\DeferAfterResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendDocumentRejectedMail
{
    public function __construct(private readonly PortalTokenService $tokens) {}

    public function handle(DocumentRejected $event): void
    {
        $documentId = $event->document->getKey();
        $tokens = $this->tokens;

        DeferAfterResponse::dispatch(function () use ($documentId, $tokens) {
            $document = Document::query()
                ->with(['request.organization'])
                ->find($documentId);
            if ($document === null || empty($document->request?->primary_applicant_email)) {
                Log::warning('document.rejected.notify_skipped_missing_email', [
                    'document_id' => $documentId,
                ]);

                return;
            }

            Mail::to($document->request->primary_applicant_email)
                ->send(new DocumentRejectedMail($document, $tokens));
        });
    }
}
