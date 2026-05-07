<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Documents\IssueUploadUrl;
use App\Actions\Documents\RegisterUploadedFile;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Documents\FinaliseUploadRequest;
use App\Http\Requests\Api\Documents\IssueUploadUrlRequest;
use App\Http\Resources\DocumentFileResource;
use App\Models\Document;
use Illuminate\Http\JsonResponse;

/**
 * Two-step upload flow:
 *   1. POST /documents/{document}/upload-url → returns a time-limited
 *      presigned PUT URL pointing at R2. The client uploads directly to
 *      R2 — the backend never touches the file bytes.
 *   2. POST /documents/{document}/files → finalise. Backend verifies the
 *      object is actually in R2, records metadata, queues a scan.
 *
 * This split avoids proxying large uploads through PHP and lets us
 * enforce per-document MIME/size quotas at URL-issue time.
 */
class DocumentUploadController
{
    use ApiResponse;

    public function __construct(
        private readonly IssueUploadUrl $issueAction,
        private readonly RegisterUploadedFile $registerAction,
    ) {}

    public function issue(IssueUploadUrlRequest $request, Document $document): JsonResponse
    {
        $payload = $request->validated();

        $result = $this->issueAction->execute(
            actor: $request->user(),
            document: $document,
            filename: $payload['filename'],
            contentType: $payload['content_type'],
            sizeBytes: (int) $payload['size_bytes'],
        );

        return $this->success(data: $result->toArray(), status: 201);
    }

    public function finalise(FinaliseUploadRequest $request, Document $document): JsonResponse
    {
        $payload = $request->validated();

        $file = $this->registerAction->execute(
            actor: $request->user(),
            document: $document,
            storagePath: $payload['storage_path'],
            filename: $payload['filename'],
            mimeType: $payload['mime_type'],
            sizeBytes: (int) $payload['size_bytes'],
            sha256: $payload['sha256'] ?? null,
        );

        $file->load('uploadedBy');

        return $this->success(data: new DocumentFileResource($file), status: 201);
    }
}
