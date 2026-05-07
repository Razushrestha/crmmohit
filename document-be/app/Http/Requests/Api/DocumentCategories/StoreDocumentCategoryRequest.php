<?php

namespace App\Http\Requests\Api\DocumentCategories;

use App\Models\DocumentCategory;
use Illuminate\Foundation\Http\FormRequest;

class StoreDocumentCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', DocumentCategory::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'position' => ['nullable', 'integer', 'min:0'],
            'status' => ['nullable', 'string', 'in:active,archived'],
        ];
    }
}
