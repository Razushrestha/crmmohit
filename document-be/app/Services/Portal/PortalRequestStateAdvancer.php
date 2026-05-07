<?php

namespace App\Services\Portal;

use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\InProgress;
use App\Domain\Requests\States\Sent;
use App\Domain\Requests\States\Viewed;
use App\Models\Document;
use App\Models\DocumentRequest;

/**
 * When an applicant uploads, marks a document as unavailable, etc., we may
 * need to move the request forward (Sent → Viewed → InProgress → AwaitingReview).
 * Centralised so every portal action reuses the same state graph.
 */
final class PortalRequestStateAdvancer
{
    public function afterApplicantProgress(DocumentRequest $portalRequest): void
    {
        $portalRequest->refresh();
        $state = $portalRequest->state;

        if ($state instanceof Sent) {
            $this->tryTransition($portalRequest, Viewed::class);
            $portalRequest->refresh();
            $state = $portalRequest->state;
        }

        if ($state instanceof Viewed) {
            $this->tryTransition($portalRequest, InProgress::class);
            $portalRequest->refresh();
            $state = $portalRequest->state;
        }

        if ($state instanceof InProgress && $this->allRequiredDocsAddressed($portalRequest)) {
            $this->tryTransition($portalRequest, AwaitingReview::class);
        }
    }

    private function tryTransition(DocumentRequest $portalRequest, string $target): void
    {
        try {
            $portalRequest->state->transitionTo($target);
        } catch (\Throwable) {
        }
    }

    private function allRequiredDocsAddressed(DocumentRequest $request): bool
    {
        $required = $request->documents()->where('is_required', true);
        if ($required->count() === 0) {
            return false;
        }

        $pending = (clone $required)
            ->whereNotIn('status', [
                Document::STATUS_SUBMITTED,
                Document::STATUS_APPROVED,
                Document::STATUS_NOT_APPLICABLE,
            ])
            ->exists();

        return ! $pending;
    }
}
