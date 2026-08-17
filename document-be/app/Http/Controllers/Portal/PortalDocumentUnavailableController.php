<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\Portal\PortalDocumentResource;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Services\Audit\AuditLogger;
use App\Services\Notifications\WorkspaceNotificationDispatcher;
use App\Services\Portal\PortalRequestStateAdvancer;
use App\Support\Organizations\PortalDueDatePolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class PortalDocumentUnavailableController
{
    use ApiResponse;

    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly PortalRequestStateAdvancer $stateAdvancer,
        private readonly WorkspaceNotificationDispatcher $workspaceNotificationDispatcher,
    ) {}

    public function store(DocumentRequest $request, Document $document): JsonResponse
    {
        if ($document->request_id !== $request->id) {
            abort(404);
        }

        if (PortalDueDatePolicy::portalDocumentActionsBlocked($request)) {
            return $this->failure(
                code: 'portal.due_date_passed',
                message: __('This request is past its due date. Please contact your broker.'),
                status: 403,
            );
        }

        if ($document->status === Document::STATUS_NOT_APPLICABLE) {
            $document->load('activeFile');

            return $this->success(data: new PortalDocumentResource($document));
        }

        if (! in_array($document->status, [
            Document::STATUS_REQUESTED,
            Document::STATUS_REJECTED,
        ], true)) {
            return $this->failure(
                code: 'portal.document_cannot_mark_unavailable',
                message: 'This document cannot be marked as unavailable in its current state.',
                status: 422,
            );
        }

        DB::transaction(function () use ($document, $request): void {
            $document->forceFill(['status' => Document::STATUS_NOT_APPLICABLE])->save();

            $this->auditLogger->log(
                AuditAction::DocumentMarkedUnavailable,
                actor: null,
                actorType: ActorType::Applicant,
                entityType: Document::class,
                entityId: $document->id,
                afterState: [
                    'request_uuid' => $request->uuid,
                    'document_uuid' => $document->uuid,
                    'document_line_label' => $document->name,
                    'primary_applicant_name' => (string) $request->primary_applicant_name,
                    'primary_applicant_email' => $request->primary_applicant_email,
                ],
                organizationId: $request->organization_id,
            );
        });

        $document->refresh()->load('activeFile');
        $this->workspaceNotificationDispatcher->documentMarkedUnavailable($document->fresh(['request']));
        $this->stateAdvancer->afterApplicantProgress($request);

        return $this->success(data: new PortalDocumentResource($document));
    }
}
