<?php

namespace App\Actions\Documents;

use App\Actions\Action;
use App\Actions\Requests\TransitionRequestState;
use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\Comment;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Deletes every stored file version for a checklist line item and resets the
 * {@see Document} row to {@see Document::STATUS_REQUESTED}. Intended for
 * admins correcting mistaken uploads without deleting the parent request.
 */
final class ClearDocumentSubmission extends Action
{
    public function __construct(
        private readonly FilesystemFactory $filesystems,
        private readonly AuditLogger $auditLogger,
        private readonly TransitionRequestState $transitionRequestState,
    ) {}

    public function execute(User $actor, Document $document): Document
    {
        $document->loadMissing(['files', 'request']);

        if ($document->files->isEmpty()) {
            throw new RuntimeException('No uploaded files to remove.');
        }

        return DB::transaction(function () use ($actor, $document): Document {
            foreach ($document->files as $file) {
                $disk = $this->filesystems->disk($file->storage_disk ?: 'r2');
                if ($disk->exists($file->storage_path)) {
                    $disk->delete($file->storage_path);
                }
                $file->forceDelete();
            }

            $document->update([
                'status' => Document::STATUS_REQUESTED,
                'reject_reason' => null,
                'approved_at' => null,
                'rejected_at' => null,
            ]);

            $document->comments()->create([
                'request_id' => $document->request_id,
                'user_id' => $actor->id,
                'kind' => Comment::KIND_SYSTEM,
                'body' => 'Uploaded files were removed from this checklist item.',
                'meta' => [
                    'document_uuid' => $document->uuid,
                ],
            ]);

            $this->auditLogger->log(
                AuditAction::DocumentSubmissionRemoved,
                $actor,
                ActorType::User,
                Document::class,
                $document->id,
                ['had_files' => true],
                [
                    'status' => Document::STATUS_REQUESTED,
                    'request_uuid' => (string) $document->request->uuid,
                    'document_uuid' => (string) $document->uuid,
                    'document_line_label' => (string) $document->name,
                ],
                ['name' => $document->name],
            );

            $this->maybeReopenRequestForApplicant($actor, $document);

            return $document->fresh(['files', 'activeFile']) ?? $document;
        });
    }

    private function maybeReopenRequestForApplicant(User $actor, Document $document): void
    {
        $request = $document->request instanceof DocumentRequest
            ? $document->request->fresh(['documents'])
            : DocumentRequest::query()->with('documents')->find($document->request_id);

        if (! $request instanceof DocumentRequest) {
            return;
        }

        $state = (string) $request->state;
        if (! in_array($state, ['awaiting_review', 'completed'], true)) {
            return;
        }

        $this->transitionRequestState->execute($actor, $request, 'in_progress');
    }
}
