<?php

namespace App\Http\Requests\Api\Compliance;

use App\Models\DataSubjectRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreDataSubjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'subject_type' => ['required', 'string', Rule::in(['applicant', 'tenant_user'])],
            'subject_name' => ['nullable', 'string', 'max:255'],
            'subject_email' => ['required', 'email', 'max:255'],
            'request_type' => [
                'required',
                'string',
                Rule::in([
                    DataSubjectRequest::TYPE_ACCESS_EXPORT,
                    DataSubjectRequest::TYPE_ERASURE,
                ]),
            ],
            'legal_region' => ['nullable', 'string', 'max:32'],
            'request_notes' => ['nullable', 'string', 'max:4000'],
            'due_at' => ['nullable', 'date'],
        ];
    }
}
