<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Documents\ClearDocumentSubmission;
use App\Actions\Documents\IssueActiveFileDownloadUrl;
use App\Actions\Documents\ReviewDocument;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Documents\ReviewDocumentRequest;
use App\Http\Resources\DocumentResource;
use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class DocumentController
{
    use ApiResponse;

    public function __construct(
        private readonly ReviewDocument $reviewAction,
        private readonly IssueActiveFileDownloadUrl $issueDownloadAction,
        private readonly ClearDocumentSubmission $clearDocumentSubmission,
    ) {}

    public function show(Document $document): JsonResponse
    {
        auth()->user()->can('view', $document) ?: abort(403);

        $document->load(['files.uploadedBy', 'activeFile.uploadedBy']);

        return $this->success(data: new DocumentResource($document));
    }

    public function downloadUrl(Request $request, Document $document): JsonResponse
    {
        auth()->user()->can('view', $document) ?: abort(403);
        $document->load('activeFile');
        $inline = $request->query('disposition') !== 'attachment';

        try {
            $result = $this->issueDownloadAction->execute($document, inline: $inline);
        } catch (RuntimeException $e) {
            $infected = str_contains($e->getMessage(), 'malware');
            $notApproved = str_contains(strtolower($e->getMessage()), 'approved');
            if ($infected) {
                return $this->failure(
                    code: 'document.infected',
                    message: $e->getMessage(),
                    status: 409,
                );
            }
            if ($notApproved) {
                return $this->failure(
                    code: 'document.not_approved',
                    message: $e->getMessage(),
                    status: 422,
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

    public function destroy(Document $document): JsonResponse
    {
        auth()->user()->can('delete', $document) ?: abort(403);

        try {
            $this->clearDocumentSubmission->execute(auth()->user(), $document);
        } catch (RuntimeException $e) {
            return $this->failure(
                code: 'document.clear_failed',
                message: $e->getMessage(),
                status: 422,
            );
        }

        return $this->success(data: ['cleared' => true]);
    }

    public function review(ReviewDocumentRequest $request, Document $document): JsonResponse
    {
        $payload = $request->validated();

        $document = $this->reviewAction->execute(
            actor: $request->user(),
            document: $document,
            decision: $payload['decision'],
            reason: $payload['reason'] ?? null,
        );

        $document->load(['activeFile.uploadedBy']);

        return $this->success(data: new DocumentResource($document));
    }
}
