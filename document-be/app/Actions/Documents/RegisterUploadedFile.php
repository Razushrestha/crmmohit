<?php

namespace App\Actions\Documents;

use App\Actions\Action;
use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Models\User;
use App\Jobs\ProcessDocumentMetadataExtraction;
use App\Jobs\ScanDocumentFile;
use App\Services\Audit\AuditLogger;
use App\Services\Documents\UploadedFileNormalizer;
use App\Services\Notifications\WorkspaceNotificationDispatcher;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Finalises a client-driven direct upload:
 *   - Verifies the object exists in R2 (defence against clients claiming
 *     to have uploaded something they never did).
 *   - Creates a DocumentFile row, marking any previous active file as
 *     superseded — we never delete historical versions (PRD: versioning).
 *   - Advances the parent Document.status to `submitted`.
 *   - Queues a virus scan (stub for now; wired in post-Batch 2).
 *
 * This action is the single source of truth for "an uploaded file now
 * belongs to a document", which lets the policy layer trust the
 * document_files table.
 */
class RegisterUploadedFile extends Action
{
    public function __construct(
        private readonly FilesystemFactory $filesystems,
        private readonly AuditLogger $auditLogger,
        private readonly UploadedFileNormalizer $normalizer,
    ) {}

    public function execute(
        ?User $actor,
        Document $document,
        string $storagePath,
        string $filename,
        string $mimeType,
        int $sizeBytes,
        ?string $sha256 = null,
    ): DocumentFile {
        $this->assertStoragePathInDocumentScope($document, $storagePath);

        $disk = $this->filesystems->disk('r2');

        if (! $disk->exists($storagePath)) {
            throw new RuntimeException(
                "Uploaded object not found at storage path: {$storagePath}"
            );
        }

        // Cross-check the declared size against the object actually in
        // R2 — prevents a client from understating size to bypass quota.
        $actualSize = $disk->size($storagePath);
        if ($actualSize !== $sizeBytes) {
            $sizeBytes = $actualSize;
        }

        $normalized = $this->normalizer->normalize(
            storagePath: $storagePath,
            filename: $filename,
            mimeType: $mimeType,
            sizeBytes: $sizeBytes,
        );
        $storagePath = $normalized['storage_path'];
        $filename = $normalized['filename'];
        $mimeType = $normalized['mime_type'];
        $sizeBytes = $normalized['size_bytes'];

        $this->assertStoragePathInDocumentScope($document, $storagePath);

        return DB::transaction(function () use (
            $actor, $document, $storagePath, $filename, $mimeType, $sizeBytes, $sha256
        ): DocumentFile {
            // Mark any previously active version as inactive so exactly
            // one DocumentFile per document carries `is_active = true`.
            $document->files()->where('is_active', true)->update(['is_active' => false]);

            $nextVersion = (int) ($document->files()->max('version') ?? 0) + 1;

            $file = $document->files()->create([
                'uploaded_by_id' => $actor?->id,
                'version' => $nextVersion,
                'is_active' => true,
                'filename' => $filename,
                'storage_path' => $storagePath,
                'storage_disk' => 'r2',
                'mime_type' => $mimeType,
                'size_bytes' => $sizeBytes,
                'sha256' => $sha256,
                'virus_scan_status' => DocumentFile::VIRUS_SCAN_PENDING,
                'uploaded_at' => now(),
            ]);

            if ($document->status === Document::STATUS_REQUESTED
                || $document->status === Document::STATUS_REJECTED) {
                $document->update(['status' => Document::STATUS_SUBMITTED]);
            }

            $document->loadMissing('request');

            $this->auditLogger->log(
                AuditAction::FileUploaded,
                actor: $actor,
                actorType: $actor === null ? ActorType::Applicant : ActorType::User,
                entityType: DocumentFile::class,
                entityId: $file->id,
                afterState: [
                    'document_id' => $document->id,
                    'document_uuid' => (string) $document->uuid,
                    'document_line_label' => (string) $document->name,
                    'request_uuid' => (string) $document->request->uuid,
                    'primary_applicant_name' => (string) $document->request->primary_applicant_name,
                    'primary_applicant_email' => $document->request->primary_applicant_email,
                    'version' => $nextVersion,
                    'size_bytes' => $sizeBytes,
                    'mime_type' => $mimeType,
                ],
                organizationId: $document->request->organization_id,
            );

            DB::afterCommit(function () use ($file, $actor): void {
                ScanDocumentFile::dispatch($file->id);
                ProcessDocumentMetadataExtraction::dispatch($file->document_id, $file->id);

                $document = Document::query()->with('request')->find($file->document_id);
                if ($document !== null) {
                    app(WorkspaceNotificationDispatcher::class)->documentUploaded($document, $actor);
                }
            });

            return $file;
        });
    }

    private function assertStoragePathInDocumentScope(Document $document, string $storagePath): void
    {
        $prefix = sprintf(
            'org-%d/documents/%d/',
            (int) $document->request->organization_id,
            (int) $document->id,
        );

        if (! str_starts_with($storagePath, $prefix)) {
            throw new RuntimeException('Upload path is outside the permitted document scope.');
        }
    }
}
