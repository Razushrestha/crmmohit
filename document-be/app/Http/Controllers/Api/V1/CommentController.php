<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Comments\CreateComment;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Comments\StoreCommentRequest;
use App\Http\Resources\CommentResource;
use App\Models\Comment;
use App\Models\Document;
use App\Models\DocumentRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CommentController
{
    use ApiResponse;

    public function __construct(private readonly CreateComment $createAction) {}

    public function index(Request $http, DocumentRequest $request): JsonResponse
    {
        auth()->user()->can('view', $request) ?: abort(403);

        $q = $request->comments()->with('author')->orderBy('created_at');
        $kind = $http->query('kind');
        if (is_string($kind) && $kind !== '' && $kind !== 'all') {
            if (in_array($kind, [
                Comment::KIND_COMMENT,
                Comment::KIND_SYSTEM,
                Comment::KIND_PORTAL,
            ], true)) {
                $q->where('kind', $kind);
            }
        }

        if ($kind === null || $kind === '' || $kind === 'all' || $kind === Comment::KIND_PORTAL) {
            DocumentRequest::query()
                ->whereKey($request->id)
                ->update(['portal_messages_read_at' => now()]);
        }

        $comments = $q->get();

        return $this->success(data: CommentResource::collection($comments));
    }

    public function store(StoreCommentRequest $httpRequest, DocumentRequest $request): JsonResponse
    {
        auth()->user()->can('view', $request) ?: abort(403);

        $document = null;
        if (! empty($httpRequest->validated()['document_uuid'])) {
            $document = Document::where('uuid', $httpRequest->validated()['document_uuid'])
                ->where('request_id', $request->id)
                ->firstOrFail();
        }

        $comment = $this->createAction->execute(
            actor: $httpRequest->user(),
            request: $request,
            document: $document,
            body: $httpRequest->validated()['body'],
            audience: (string) ($httpRequest->validated()['audience'] ?? 'team'),
        );

        return $this->success(data: new CommentResource($comment), status: 201);
    }
}
