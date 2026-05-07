<?php

namespace App\Actions\Documents;

use App\Actions\Action;
use App\Actions\Requests\TransitionRequestState;
use App\Domain\Enums\AuditAction;
use App\Events\DocumentRejected;
use App\Jobs\ProcessDocumentMetadataExtraction;
use App\Models\Comment;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use App\Services\Notifications\WorkspaceNotificationDispatcher;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Internal reviewer action (admin / broker): approve, reject, or request
 * a replacement for the active file on a document.
 *
 * Writes a system comment alongside the status change so the request
 * timeline shows the decision without relying on audit log reads.
 */
class ReviewDocument extends Action
{
    public const DECISION_APPROVED = 'approved';

    public const DECISION_REJECTED = 'rejected';

    public const DECISION_REPLACEMENT = 'replacement_requested';

    private const DECISIONS = [
        self::DECISION_APPROVED,
        self::DECISION_REJECTED,
        self::DECISION_REPLACEMENT,
    ];

    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly TransitionRequestState $transitionRequestState,
    ) {}

    public function execute(
        User $actor,
        Document $document,
        string $decision,
        ?string $reason = null,
    ): Document {
        if (! in_array($decision, self::DECISIONS, true)) {
            throw new InvalidArgumentException("Unknown review decision: {$decision}");
        }

        return DB::transaction(function () use ($actor, $document, $decision, $reason): Document {
            $document->loadMissing('request');

            $before = ['status' => $document->status, 'reject_reason' => $document->reject_reason];

            $updates = match ($decision) {
                self::DECISION_APPROVED => [
                    'status' => Document::STATUS_APPROVED,
                    'reject_reason' => null,
                    'approved_at' => now(),
                    'rejected_at' => null,
                ],
                self::DECISION_REJECTED,
                self::DECISION_REPLACEMENT => [
                    'status' => Document::STATUS_REJECTED,
                    'reject_reason' => $reason,
                    'rejected_at' => now(),
                    'approved_at' => null,
                ],
            };

            $document->update($updates);

            $document->comments()->create([
                'request_id' => $document->request_id,
                'user_id' => $actor->id,
                'kind' => Comment::KIND_SYSTEM,
                'body' => $this->systemBody($decision, $reason),
                'meta' => [
                    'decision' => $decision,
                    'document_uuid' => $document->uuid,
                ],
            ]);

            $this->auditLogger->log(
                $this->auditAction($decision),
                actor: $actor,
                entityType: Document::class,
                entityId: $document->id,
                beforeState: $before,
                afterState: [
                    'status' => $document->status,
                    'reject_reason' => $document->reject_reason,
                    'request_uuid' => (string) $document->request->uuid,
                    'document_uuid' => (string) $document->uuid,
                    'document_line_label' => (string) $document->name,
                    'primary_applicant_name' => (string) $document->request->primary_applicant_name,
                    'primary_applicant_email' => $document->request->primary_applicant_email,
                ],
            );

            $fresh = $document->fresh(['activeFile']);

            if (in_array($decision, [self::DECISION_REJECTED, self::DECISION_REPLACEMENT], true)) {
                $this->maybeReopenRequestForApplicant($actor, $document);
                // Defer to the transaction commit so the listener queue-worker
                // never sees a row that was later rolled back.
                DB::afterCommit(function () use ($fresh): void {
                    DocumentRejected::dispatch($fresh);
                });
            }

            if ($decision === self::DECISION_APPROVED) {
                $this->maybeMarkRequestComplete($actor, $document);
                $activeFileId = $document->activeFile?->id;
                if ($activeFileId) {
                    DB::afterCommit(function () use ($document, $activeFileId): void {
                        ProcessDocumentMetadataExtraction::dispatch($document->id, $activeFileId);
                    });
                }
            }

            DB::afterCommit(function () use ($fresh, $decision, $actor, $reason): void {
                app(WorkspaceNotificationDispatcher::class)->documentReviewed($fresh, $decision, $actor, $reason);
            });

            return $fresh;
        });
    }

    /**
     * When the last *required* document is approved and the request is
     * awaiting review, move it to the terminal {@see Completed} state. The
     * {@see \App\Domain\Requests\Transitions\MarkCompleted} transition
     * dispatches {@see \App\Events\RequestCompleted} so brokers are notified.
     */
    private function maybeMarkRequestComplete(User $actor, Document $document): void
    {
        $request = $document->request->fresh(['documents']);
        if (! $request instanceof DocumentRequest) {
            return;
        }

        if ((string) $request->state !== 'awaiting_review') {
            return;
        }

        if (! $this->allRequiredDocumentsApproved($request)) {
            return;
        }

        $this->transitionRequestState->execute($actor, $request, 'completed');
    }

    /**
     * A rejection hands control back to the applicant, so timeline state
     * must return to in-progress while they upload replacements.
     */
    private function maybeReopenRequestForApplicant(User $actor, Document $document): void
    {
        $request = $document->request->fresh(['documents']);
        if (! $request instanceof DocumentRequest) {
            return;
        }

        $state = (string) $request->state;
        if (! in_array($state, ['awaiting_review', 'completed'], true)) {
            return;
        }

        $this->transitionRequestState->execute($actor, $request, 'in_progress');
    }

    private function allRequiredDocumentsApproved(DocumentRequest $request): bool
    {
        $docs = $request->documents;
        if ($docs->isEmpty()) {
            return false;
        }

        foreach ($docs->where('is_required', true) as $doc) {
            if (! in_array($doc->status, [Document::STATUS_APPROVED, Document::STATUS_NOT_APPLICABLE], true)) {
                return false;
            }
        }

        return true;
    }

    private function auditAction(string $decision): AuditAction
    {
        return match ($decision) {
            self::DECISION_APPROVED => AuditAction::DocumentApproved,
            self::DECISION_REJECTED => AuditAction::DocumentRejected,
            self::DECISION_REPLACEMENT => AuditAction::DocumentReplacementRequested,
        };
    }

    private function systemBody(string $decision, ?string $reason): string
    {
        return match ($decision) {
            self::DECISION_APPROVED => 'Document approved.',
            self::DECISION_REJECTED => 'Document rejected'.($reason ? ": {$reason}" : '.'),
            self::DECISION_REPLACEMENT => 'Replacement requested'.($reason ? ": {$reason}" : '.'),
        };
    }
}
