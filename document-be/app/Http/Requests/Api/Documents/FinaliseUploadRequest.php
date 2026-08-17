<?php

namespace App\Http\Requests\Api\Documents;

use App\Models\Document;
use Illuminate\Foundation\Http\FormRequest;

class FinaliseUploadRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('view', $this->route('document')?->request) ?? false;
    }

    public function rules(): array
    {
        /** @var Document|null $document */
        $document = $this->route('document');
        $organizationId = (int) ($document?->request?->organization_id ?? 0);
        $documentId = (int) ($document?->id ?? 0);

        return [
            'storage_path' => [
                'required',
                'string',
                'max:512',
                static function (string $attribute, mixed $value, \Closure $fail) use ($organizationId, $documentId): void {
                    if (! is_string($value) || $organizationId <= 0 || $documentId <= 0) {
                        return;
                    }

                    $expectedPrefix = sprintf('org-%d/documents/%d/', $organizationId, $documentId);
                    if (! str_starts_with($value, $expectedPrefix)) {
                        $fail("The {$attribute} must reference the current document upload key.");
                    }
                },
            ],
            'filename' => ['required', 'string', 'max:255'],
            'mime_type' => ['required', 'string', 'max:120'],
            'size_bytes' => ['required', 'integer', 'min:1'],
            'sha256' => ['nullable', 'string', 'size:64'],
        ];
    }
}
