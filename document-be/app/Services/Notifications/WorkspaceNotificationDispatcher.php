<?php

namespace App\Services\Notifications;

use App\Actions\Documents\ReviewDocument;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Notifications\WorkspaceActivityNotification;
use Illuminate\Support\Collection;

/**
 * Sends filtered in-app notifications to request stakeholders (assigned broker + creator).
 *
 * Keeps noise low: request viewed → in_progress transitions do not notify here.
 */
final class WorkspaceNotificationDispatcher
{
    /** @var list<string> */
    private const NOTIFY_REQUEST_STATES = ['sent', 'awaiting_review', 'completed', 'rejected', 'expired'];

    public function documentUploaded(Document $document, ?User $actor): void
    {
        $document->loadMissing('request');
        $request = $document->request;
        if ($request === null) {
            return;
        }

        $label = (string) $document->name;
        $who = $actor === null ? __('Applicant') : (string) $actor->name;
        $payload = [
            'type' => 'document_uploaded',
            'ui_kind' => 'info',
            'title' => __('Document uploaded'),
            'message' => __(':who uploaded :doc.', ['who' => $who, 'doc' => $label]),
            'request_id' => (string) $request->uuid,
            'document_uuid' => (string) $document->uuid,
            'comment_id' => null,
            'entity_type' => 'document',
            'entity_id' => (string) $document->uuid,
            'link_path' => $this->linkPath((string) $request->uuid, (string) $document->uuid),
            'client_name' => (string) $request->primary_applicant_name,
            'actor_name' => $actor === null ? null : (string) $actor->name,
            'dedupe_key' => null,
        ];

        $this->notifyStakeholders($request, $payload, $actor);
    }

    public function documentMarkedUnavailable(Document $document): void
    {
        $document->loadMissing('request');
        $request = $document->request;
        if ($request === null) {
            return;
        }

        $label = (string) $document->name;
        $payload = [
            'type' => 'document_marked_unavailable',
            'ui_kind' => 'info',
            'title' => __('Document marked not applicable'),
            'message' => __('Applicant marked :doc as not applicable.', ['doc' => $label]),
            'request_id' => (string) $request->uuid,
            'document_uuid' => (string) $document->uuid,
            'comment_id' => null,
            'entity_type' => 'document',
            'entity_id' => (string) $document->uuid,
            'link_path' => $this->linkPath((string) $request->uuid, (string) $document->uuid),
            'client_name' => (string) $request->primary_applicant_name,
            'actor_name' => null,
            'dedupe_key' => null,
        ];

        $this->notifyStakeholders($request, $payload, null);
    }

    public function documentReviewed(Document $document, string $decision, User $actor, ?string $reason): void
    {
        $document->loadMissing('request');
        $request = $document->request;
        if ($request === null) {
            return;
        }

        $label = (string) $document->name;
        $suffix = ($reason !== null && trim($reason) !== '') ? ' '.$reason : '';

        [$semanticType, $uiKind, $title] = match ($decision) {
            ReviewDocument::DECISION_APPROVED => ['document_approved', 'success', __('Document approved')],
            ReviewDocument::DECISION_REJECTED => ['document_rejected', 'error', __('Document rejected')],
            ReviewDocument::DECISION_REPLACEMENT => ['replacement_requested', 'warning', __('Replacement requested')],
            default => ['document_reviewed', 'info', __('Document updated')],
        };

        $message = match ($decision) {
            ReviewDocument::DECISION_APPROVED => __(':who approved :doc.', ['who' => $actor->name, 'doc' => $label]),
            ReviewDocument::DECISION_REJECTED => __(':who rejected :doc.:suffix', ['who' => $actor->name, 'doc' => $label, 'suffix' => $suffix]),
            ReviewDocument::DECISION_REPLACEMENT => __(':who requested a replacement for :doc.:suffix', ['who' => $actor->name, 'doc' => $label, 'suffix' => $suffix]),
            default => __(':who updated :doc.', ['who' => $actor->name, 'doc' => $label]),
        };

        $payload = [
            'type' => $semanticType,
            'ui_kind' => $uiKind,
            'title' => $title,
            'message' => $message,
            'request_id' => (string) $request->uuid,
            'document_uuid' => (string) $document->uuid,
            'comment_id' => null,
            'entity_type' => 'document',
            'entity_id' => (string) $document->uuid,
            'link_path' => $this->linkPath((string) $request->uuid, (string) $document->uuid),
            'client_name' => (string) $request->primary_applicant_name,
            'actor_name' => (string) $actor->name,
            'dedupe_key' => null,
        ];

        $this->notifyStakeholders($request, $payload, $actor);
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    public function onRequestStateTransition(
        DocumentRequest $request,
        string $before,
        string $after,
        ?User $actor,
        array $metadata = [],
    ): void {
        if ($before === $after) {
            return;
        }

        if (! in_array($after, self::NOTIFY_REQUEST_STATES, true)) {
            return;
        }

        $request->loadMissing(['assignedBroker', 'creator']);

        $client = (string) $request->primary_applicant_name;
        $template = trim((string) ($request->template_name ?? ''));

        [$type, $uiKind, $title, $message] = match ($after) {
            'sent' => [
                'request_sent',
                'info',
                __('Request sent'),
                $template !== ''
                    ? __('Invitation sent to :client (:template).', ['client' => $client, 'template' => $template])
                    : __('Invitation sent to :client.', ['client' => $client]),
            ],
            'awaiting_review' => [
                'awaiting_review',
                'warning',
                __('Awaiting review'),
                __('All required documents are in — :client’s request is ready for review.', ['client' => $client]),
            ],
            'completed' => [
                'request_completed',
                'success',
                __('Request completed'),
                __('Request for :client is complete.', ['client' => $client]),
            ],
            'rejected' => [
                'request_rejected',
                'error',
                __('Request rejected'),
                $this->requestRejectedMessage($client, $metadata),
            ],
            'expired' => [
                'request_expired',
                'warning',
                __('Request expired'),
                __('The portal link for :client has expired.', ['client' => $client]),
            ],
            default => [null, null, null, null],
        };

        if ($type === null || $title === null || $message === null || $uiKind === null) {
            return;
        }

        $payload = [
            'type' => $type,
            'ui_kind' => $uiKind,
            'title' => $title,
            'message' => $message,
            'request_id' => (string) $request->uuid,
            'document_uuid' => null,
            'comment_id' => null,
            'entity_type' => 'request',
            'entity_id' => (string) $request->uuid,
            'link_path' => $this->linkPath((string) $request->uuid),
            'client_name' => $client,
            'actor_name' => $actor === null ? null : (string) $actor->name,
            'dedupe_key' => null,
        ];

        $this->notifyStakeholders($request, $payload, $actor);
    }

    public function notifyRequestSlaOverdue(DocumentRequest $request, string $dedupeKey): void
    {
        $request->loadMissing(['assignedBroker', 'creator']);
        $client = (string) $request->primary_applicant_name;
        $dueHuman = $request->due_at !== null
            ? $request->due_at->copy()->timezone(config('app.timezone'))->format('M j, Y')
            : '';

        $payload = [
            'type' => 'request_sla_overdue',
            'ui_kind' => 'error',
            'title' => __('Request past due date'),
            'message' => $dueHuman !== ''
                ? __(':client’s request is overdue (due :due).', ['client' => $client, 'due' => $dueHuman])
                : __(':client’s request is overdue.', ['client' => $client]),
            'request_id' => (string) $request->uuid,
            'document_uuid' => null,
            'comment_id' => null,
            'entity_type' => 'request',
            'entity_id' => (string) $request->uuid,
            'link_path' => $this->linkPath((string) $request->uuid),
            'client_name' => $client,
            'actor_name' => null,
            'dedupe_key' => $dedupeKey,
        ];

        $this->notifyStakeholders($request, $payload, null, $dedupeKey);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function notifyStakeholders(
        DocumentRequest $request,
        array $payload,
        ?User $excludeActor,
        ?string $dedupeKey = null,
    ): void {
        foreach ($this->stakeholders($request) as $user) {
            if ($excludeActor !== null && (int) $user->id === (int) $excludeActor->id) {
                continue;
            }

            if ($dedupeKey !== null && $this->alreadyDedupedForUser($user, $dedupeKey)) {
                continue;
            }

            $user->notify(new WorkspaceActivityNotification($payload));
        }
    }

    /** @return Collection<int, User> */
    private function stakeholders(DocumentRequest $request): Collection
    {
        $users = collect();

        if ($request->assignedBroker !== null) {
            $users->push($request->assignedBroker);
        }

        if ($request->creator !== null
            && $request->creator->id !== $request->assigned_broker_id) {
            $users->push($request->creator);
        }

        return $users->unique('id')->values();
    }

    private function linkPath(string $requestUuid, ?string $documentUuid = null, ?string $commentUuid = null): string
    {
        $query = [];
        if ($documentUuid !== null && $documentUuid !== '') {
            $query['document'] = $documentUuid;
        }
        if ($commentUuid !== null && $commentUuid !== '') {
            $query['comment'] = $commentUuid;
        }

        $path = '/requests/'.$requestUuid;
        $qs = http_build_query($query);

        return $qs !== '' ? $path.'?'.$qs : $path;
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    private function requestRejectedMessage(string $client, array $metadata): string
    {
        $reason = isset($metadata['rejection_reason']) ? trim((string) $metadata['rejection_reason']) : '';
        if ($reason !== '') {
            return __('Request for :client was rejected: :reason', ['client' => $client, 'reason' => $reason]);
        }

        return __('Request for :client was rejected.', ['client' => $client]);
    }

    private function alreadyDedupedForUser(User $user, string $dedupeKey): bool
    {
        return $user->notifications()
            ->where('type', WorkspaceActivityNotification::class)
            ->where('data->dedupe_key', $dedupeKey)
            ->exists();
    }
}
