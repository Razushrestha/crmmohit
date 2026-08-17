<?php

namespace App\Http\Requests\Portal;

use App\Models\DocumentRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Applicant-side presign request. Authorisation is "the portal token matches
 * the request that owns this document" — the middleware already verified the
 * token and stashed the request, so we just cross-check ownership here.
 */
class PortalIssueUploadUrlRequest extends FormRequest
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
        $portalRequest = $this->attributes->get('portalRequest');
        $document = $this->route('document');

        if (! $portalRequest instanceof DocumentRequest || $document === null) {
            return false;
        }

        return $document->request_id === $portalRequest->id;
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
