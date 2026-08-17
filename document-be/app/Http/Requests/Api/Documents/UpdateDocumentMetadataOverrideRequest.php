<?php

namespace App\Http\Requests\Api\Documents;

use Illuminate\Foundation\Http\FormRequest;

class UpdateDocumentMetadataOverrideRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasRole('admin');
    }

    public function rules(): array
    {
        return [
            'override_data' => ['required', 'array', 'min:1'],
            'override_data.*' => ['nullable', 'string', 'max:255'],
            'override_reason' => ['required', 'string', 'max:500'],
        ];
    }
}
