<?php

namespace App\Http\Requests\Api\Documents;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReviewDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('review', $this->route('document')) ?? false;
    }

    public function rules(): array
    {
        return [
            'decision' => ['required', 'string', Rule::in(['approved', 'rejected', 'replacement_requested'])],
            'reason' => ['nullable', 'required_if:decision,rejected', 'required_if:decision,replacement_requested', 'string', 'max:1000'],
        ];
    }
}
