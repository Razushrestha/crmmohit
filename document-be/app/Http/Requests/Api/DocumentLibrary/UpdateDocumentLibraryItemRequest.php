<?php

namespace App\Http\Requests\Api\DocumentLibrary;

use Illuminate\Foundation\Http\FormRequest;

class UpdateDocumentLibraryItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('item')) ?? false;
    }

    public function rules(): array
    {
        return (new StoreDocumentLibraryItemRequest)->rules();
    }
}
