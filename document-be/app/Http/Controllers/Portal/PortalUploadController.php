<?php

namespace App\Http\Controllers\Portal;

use App\Actions\Documents\IssueActiveFileDownloadUrl;
use App\Actions\Documents\IssueUploadUrl;
use App\Actions\Documents\RegisterUploadedFile;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Portal\PortalFinaliseUploadRequest;
use App\Http\Requests\Portal\PortalIssueUploadUrlRequest;
use App\Http\Resources\DocumentFileResource;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Services\Portal\PortalRequestStateAdvancer;
use App\Support\Organizations\PortalDueDatePolicy;
use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * Applicant-side two-step upload:
 *   1. POST /portal/documents/{document}/upload-url  → presigned PUT URL
 *   2. POST /portal/documents/{document}/files       → finalise + auto-advance state
 *
 * Reuses the same IssueUploadUrl / RegisterUploadedFile actions as the internal
 * API — file metadata, versioning, and the virus-scan queue all converge on
 * one code path. The state-machine progression is the only portal-specific
 * concern and is handled inline.
 */
class PortalUploadController
{
    use ApiResponse;

    public function __construct(
        private readonly IssueUploadUrl $issueAction,
        private readonly RegisterUploadedFile $registerAction,
        private readonly IssueActiveFileDownloadUrl $issueDownloadAction,
        private readonly PortalRequestStateAdvancer $stateAdvancer,
    ) {}

    public function issue(
        PortalIssueUploadUrlRequest $form,
        DocumentRequest $request,
        Document $document,
    ): JsonResponse {
        if (PortalDueDatePolicy::portalDocumentActionsBlocked($request)) {
            return $this->failure(
                code: 'portal.due_date_passed',
                message: __('This request is past its due date. Please contact your broker.'),
                status: 403,
            );
        }

        $payload = $form->validated();

        $result = $this->issueAction->execute(
            actor: null,
            document: $document,
            filename: $payload['filename'],
            contentType: $payload['content_type'],
            sizeBytes: (int) $payload['size_bytes'],
        );

        return $this->success(data: $result->toArray(), status: 201);
    }

    public function downloadUrl(
        DocumentRequest $request,
        Document $document,
    ): JsonResponse {
        if ($document->request_id !== $request->id) {
            abort(404);
        }

        $document->load('activeFile');

        try {
            $result = $this->issueDownloadAction->execute($document);
        } catch (RuntimeException $e) {
            if (str_contains($e->getMessage(), 'malware')) {
                return $this->failure(
                    code: 'document.infected',
                    message: $e->getMessage(),
                    status: 409,
                );
            }

            return $this->failure(
                code: 'document.not_found',
                message: $e->getMessage(),
                status: 404,
            );
        }

        return $this->success(data: $result->toArray());
    }

    public function finalise(
        PortalFinaliseUploadRequest $form,
        DocumentRequest $request,
        Document $document,
    ): JsonResponse {
        if (PortalDueDatePolicy::portalDocumentActionsBlocked($request)) {
            return $this->failure(
                code: 'portal.due_date_passed',
                message: __('This request is past its due date. Please contact your broker.'),
                status: 403,
            );
        }

        $payload = $form->validated();

        $file = $this->registerAction->execute(
            actor: null,
            document: $document,
            storagePath: $payload['storage_path'],
            filename: $payload['filename'],
            mimeType: $payload['mime_type'],
            sizeBytes: (int) $payload['size_bytes'],
            sha256: $payload['sha256'] ?? null,
        );

        $this->stateAdvancer->afterApplicantProgress($request);

        $file->load('uploadedBy');

        return $this->success(data: new DocumentFileResource($file), status: 201);
    }

}
