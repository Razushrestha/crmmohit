<?php

namespace App\Http\Requests\Api\Requests;

use App\Actions\Requests\TransitionRequestState;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TransitionRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('transition', $this->route('request')) ?? false;
    }

    public function rules(): array
    {
        return [
            'target' => ['required', 'string', Rule::in(TransitionRequestState::ALLOWED_TARGETS)],
            'reason' => ['nullable', 'string', 'max:1000'],
            'confirm_send' => ['sometimes', 'boolean'],
        ];
    }
}
