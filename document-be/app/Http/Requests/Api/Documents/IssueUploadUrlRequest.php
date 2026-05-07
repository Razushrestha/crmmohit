<?php

namespace App\Http\Requests\Api\Documents;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates a client's request for a presigned PUT URL.
 *
 * We gate the MIME type AND size here *before* issuing the URL so the
 * client can't short-circuit limits by declaring a smaller size and
 * then streaming a larger body. R2 is also configured to reject bodies
 * larger than our `X-Amz-Decoded-Content-Length` header.
 */
class IssueUploadUrlRequest extends FormRequest
{
    private const ALLOWED_MIME = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];

    public function authorize(): bool
    {
        // The document's parent request must be visible to the actor.
        return $this->user()?->can('view', $this->route('document')?->request) ?? false;
    }

    public function rules(): array
    {
        $maxBytes = max(1, (int) ($this->route('document')?->max_size_mb ?? 20)) * 1024 * 1024;

        return [
            'filename' => ['required', 'string', 'max:255'],
            'content_type' => ['required', 'string', Rule::in(self::ALLOWED_MIME)],
            'size_bytes' => ['required', 'integer', 'min:1', "max:{$maxBytes}"],
        ];
    }
}
