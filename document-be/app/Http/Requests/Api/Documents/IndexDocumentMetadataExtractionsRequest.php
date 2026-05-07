<?php

namespace App\Http\Requests\Api\Documents;

use App\Domain\Enums\AppPermission;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexDocumentMetadataExtractionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can(AppPermission::DocumentsView->value) ?? false;
    }

    public function rules(): array
    {
        return [
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'filter' => ['sometimes', 'string', Rule::in(['all', 'low_confidence', 'failed'])],
            'max_confidence' => ['sometimes', 'integer', 'min:1', 'max:99'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('page')) {
            $this->merge(['page' => (int) $this->input('page')]);
        }
        if ($this->has('per_page')) {
            $this->merge(['per_page' => (int) $this->input('per_page')]);
        }
        if ($this->has('max_confidence')) {
            $this->merge(['max_confidence' => (int) $this->input('max_confidence')]);
        }
    }
}
