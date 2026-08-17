<?php

namespace App\Http\Requests\Api\Requests;

use App\Actions\Requests\TransitionRequestState;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkTransitionRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('viewAny', \App\Models\DocumentRequest::class);
    }

    public function rules(): array
    {
        return [
            'uuids' => ['required', 'array', 'min:1', 'max:100'],
            'uuids.*' => ['string', 'uuid', 'distinct'],
            'target' => ['required', 'string', Rule::in(TransitionRequestState::ALLOWED_TARGETS)],
            'reason' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
