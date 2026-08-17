<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Requests\States\Sent;
use App\Domain\Requests\States\Viewed;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\Portal\PortalRequestResource;
use App\Models\DocumentRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Applicant-facing entrypoint for a document request.
 *
 * The {@see \App\Http\Middleware\EnsurePortalAccess} middleware has already
 * authenticated the caller and stashed the resolved `DocumentRequest` under
 * the `portalRequest` attribute. We use that to avoid a second DB lookup
 * and to prevent controllers ever having to trust a path parameter.
 */
class PortalRequestController
{
    use ApiResponse;

    public function show(Request $http, DocumentRequest $request): JsonResponse
    {
        $staffPreview = (bool) $http->attributes->get('portalTokenIsStaff', false);
        $unlocked = $request->portalUnlocked() || $staffPreview;

        if (! $unlocked) {
            $request->load('organization');

            return $this->success(
                data: new PortalRequestResource($request),
            );
        }

        if (! $staffPreview) {
            $this->transitionOnView($request);
        }

        $request->load([
            'organization',
            'documents' => fn ($q) => $q->with('activeFile')->orderBy('position'),
            'comments' => fn ($q) => $q
                ->with('author')
                ->where('kind', \App\Models\Comment::KIND_PORTAL)
                ->orderBy('created_at'),
        ]);

        return $this->success(
            data: new PortalRequestResource($request),
        );
    }

    /**
     * Move `Sent → Viewed` on first applicant hit after unlock, with
     * best-effort handling: if the transition isn't allowed, we swallow.
     */
    private function transitionOnView(DocumentRequest $documentRequest): void
    {
        $state = $documentRequest->state;

        if ($state instanceof Sent) {
            try {
                $documentRequest->state->transitionTo(Viewed::class);
            } catch (\Throwable) {
                // Ignore — another hit may have raced ahead. Observability-only concern.
            }
        }
    }
}
