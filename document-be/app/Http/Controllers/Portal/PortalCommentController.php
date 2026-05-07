<?php

namespace App\Http\Controllers\Portal;

use App\Actions\Comments\CreatePortalComment;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Portal\PortalStoreCommentRequest;
use App\Http\Resources\CommentResource;
use App\Models\DocumentRequest;
use Illuminate\Http\JsonResponse;

class PortalCommentController
{
    use ApiResponse;

    public function __construct(private readonly CreatePortalComment $createPortalComment) {}

    public function store(PortalStoreCommentRequest $form, DocumentRequest $request): JsonResponse
    {
        $body = $form->validated()['body'];
        $comment = $this->createPortalComment->execute($request, $body);

        return $this->success(data: new CommentResource($comment), status: 201);
    }
}
