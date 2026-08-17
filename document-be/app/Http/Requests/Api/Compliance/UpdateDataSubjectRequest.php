<?php

namespace App\Http\Requests\Api\Compliance;

use App\Models\DataSubjectRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDataSubjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'status' => [
                'nullable',
                'string',
                Rule::in([
                    DataSubjectRequest::STATUS_OPEN,
                    DataSubjectRequest::STATUS_IN_PROGRESS,
                    DataSubjectRequest::STATUS_COMPLETED,
                    DataSubjectRequest::STATUS_REJECTED,
                ]),
            ],
            'resolution_notes' => ['nullable', 'string', 'max:4000'],
            'request_notes' => ['nullable', 'string', 'max:4000'],
        ];
    }
}
