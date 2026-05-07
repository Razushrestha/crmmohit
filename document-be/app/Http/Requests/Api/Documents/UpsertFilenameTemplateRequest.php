<?php

namespace App\Http\Requests\Api\Documents;

use Illuminate\Foundation\Http\FormRequest;

class UpsertFilenameTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasRole('admin');
    }

    public function rules(): array
    {
        return [
            'document_type' => ['required', 'string', 'max:64'],
            'template' => ['required', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
