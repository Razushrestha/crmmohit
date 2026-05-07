<?php

namespace App\Http\Resources;

use App\Models\Comment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Comment
 */
class CommentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'kind' => $this->kind,
            'body' => $this->body,
            'meta' => $this->meta,
            'document_id' => $this->document?->uuid,
            'author' => $this->whenLoaded('author', fn () => $this->author ? [
                'id' => $this->author->uuid,
                'name' => $this->author->name,
            ] : null),
            'created_at' => optional($this->created_at)->toIso8601String(),
        ];
    }
}
