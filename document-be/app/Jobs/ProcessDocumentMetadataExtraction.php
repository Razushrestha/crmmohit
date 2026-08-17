<?php

namespace App\Jobs;

use App\Domain\Enums\AuditAction;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Services\Audit\AuditLogger;
use App\Services\Documents\DocumentMetadataEngine;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class ProcessDocumentMetadataExtraction implements ShouldQueue
{
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public function __construct(
        private readonly int $documentId,
        private readonly int $documentFileId,
    ) {}

    public function handle(DocumentMetadataEngine $engine, AuditLogger $auditLogger): void
    {
        $document = Document::with('request')->find($this->documentId);
        $file = DocumentFile::find($this->documentFileId);

        if (! $document || ! $file) {
            return;
        }

        try {
            $extraction = $engine->process($document, $file);
            $auditLogger->log(
                AuditAction::DocumentMetadataExtracted,
                actor: null,
                entityType: get_class($extraction),
                entityId: $extraction->id,
                afterState: [
                    'document_type' => $extraction->document_type,
                    'overall_confidence' => $extraction->overall_confidence,
                    'status' => $extraction->status,
                ],
                organizationId: $document->request->organization_id,
            );
        } catch (\Throwable $e) {
            Log::warning('document.metadata.process_failed', [
                'document_id' => $this->documentId,
                'document_file_id' => $this->documentFileId,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
