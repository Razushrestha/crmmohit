<?php

namespace App\Http\Requests\Api\DocumentLibrary;

use App\Models\DocumentLibraryItem;
use Illuminate\Foundation\Http\FormRequest;

class StoreDocumentLibraryItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', DocumentLibraryItem::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:180'],
            'category' => ['nullable', 'string', 'max:120'],
            'default_description' => ['nullable', 'string', 'max:1000'],
            'applies_to_primary' => ['sometimes', 'boolean'],
            'applies_to_secondary' => ['sometimes', 'boolean'],
            'accepted_formats' => ['nullable', 'array'],
            'accepted_formats.*' => ['string', 'in:pdf,jpg,jpeg,png,docx,doc,xlsx'],
            'max_size_mb' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'tags' => ['nullable', 'array'],
            'tags.*' => ['string', 'max:50'],
            'status' => ['sometimes', 'string', 'in:active,archived'],
            'position' => ['sometimes', 'integer', 'min:0'],
        ];
    }
}
