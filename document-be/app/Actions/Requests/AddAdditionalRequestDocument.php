<?php

namespace App\Actions\Requests;

use App\Actions\Action;
use App\Domain\Enums\AuditAction;
use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\Completed;
use App\Models\Comment;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

class AddAdditionalRequestDocument extends Action
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly SendRequestReminder $sendRequestReminder,
    ) {}

    /**
     * @param  array<int, string>|null  $acceptedFormats
     * @param  array<int, string>  $notifyChannels
     */
    public function execute(
        User $actor,
        DocumentRequest $request,
        string $name,
        ?string $category,
        ?string $description,
        bool $isRequired,
        bool $appliesToPrimary,
        bool $appliesToSecondary,
        ?array $acceptedFormats,
        int $maxSizeMb,
        array $notifyChannels = ['email', 'sms'],
    ): Document {
        return DB::transaction(function () use (
            $actor,
            $request,
            $name,
            $category,
            $description,
            $isRequired,
            $appliesToPrimary,
            $appliesToSecondary,
            $acceptedFormats,
            $maxSizeMb,
            $notifyChannels,
        ): Document {
            $position = ((int) $request->documents()->max('position')) + 1;
            $doc = $request->documents()->create([
                'name' => $name,
                'category' => $category,
                'description' => $description,
                'is_required' => $isRequired,
                'applies_to_primary' => $appliesToPrimary,
                'applies_to_secondary' => $appliesToSecondary,
                'accepted_formats' => $acceptedFormats,
                'max_size_mb' => $maxSizeMb,
                'position' => $position,
                'status' => Document::STATUS_REQUESTED,
                'reject_reason' => null,
                'approved_at' => null,
                'rejected_at' => null,
            ]);

            $request->comments()->create([
                'document_id' => $doc->id,
                'user_id' => $actor->id,
                'kind' => Comment::KIND_SYSTEM,
                'body' => 'Additional document requested: '.$name.'.',
                'meta' => [
                    'document_uuid' => (string) $doc->uuid,
                    'requested_by' => (string) $actor->uuid,
                ],
            ]);

            if ($request->state instanceof AwaitingReview || $request->state instanceof Completed) {
                auth()->setUser($actor);
                $request->state->transitionTo(\App\Domain\Requests\States\InProgress::class);
            }

            $this->auditLogger->log(
                AuditAction::RequestUpdated,
                actor: $actor,
                entityType: DocumentRequest::class,
                entityId: $request->id,
                metadata: [
                    'change' => 'additional_document_requested',
                    'request_uuid' => (string) $request->uuid,
                    'document_uuid' => (string) $doc->uuid,
                    'channels' => $notifyChannels,
                ],
                organizationId: $request->organization_id,
            );

            if ((string) $request->state !== 'draft') {
                $this->sendRequestReminder->execute($request->fresh(), $actor, $notifyChannels);
            }

            return $doc->fresh(['activeFile']);
        });
    }
}
