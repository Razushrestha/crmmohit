<?php

namespace App\Http\Requests\Api\Requests;

use App\Models\DocumentRequest;
use Illuminate\Foundation\Http\FormRequest;

class UpdateDocumentRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        $request = $this->route('request');

        return $request instanceof DocumentRequest
            && $this->user()?->can('update', $request) === true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            /** ISO 8601 datetime or null to clear. Key must be sent on PATCH. */
            'due_at' => ['present', 'nullable', 'date'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('due_at') && $this->input('due_at') === '') {
            $this->merge(['due_at' => null]);
        }
    }
}
