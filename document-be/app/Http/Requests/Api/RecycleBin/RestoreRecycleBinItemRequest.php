<?php

namespace App\Http\Requests\Api\RecycleBin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RestoreRecycleBinItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'type' => [
                'required',
                'string',
                Rule::in(['document_request', 'template']),
            ],
            'id' => ['required', 'string', 'uuid'],
        ];
    }
}
