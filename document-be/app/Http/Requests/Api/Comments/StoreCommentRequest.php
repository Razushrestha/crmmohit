<?php

namespace App\Http\Requests\Api\Comments;

use App\Models\Comment;
use Illuminate\Foundation\Http\FormRequest;

class StoreCommentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Comment::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'body' => ['required', 'string', 'min:1', 'max:4000'],
            'document_uuid' => ['nullable', 'uuid', 'exists:documents,uuid'],
            'audience' => ['sometimes', 'string', 'in:team,applicant'],
        ];
    }
}
