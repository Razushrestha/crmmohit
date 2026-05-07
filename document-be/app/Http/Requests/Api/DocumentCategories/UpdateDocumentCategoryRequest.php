<?php

namespace App\Http\Requests\Api\DocumentCategories;

class UpdateDocumentCategoryRequest extends StoreDocumentCategoryRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('category')) ?? false;
    }
}
