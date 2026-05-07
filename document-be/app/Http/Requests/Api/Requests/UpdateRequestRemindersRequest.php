<?php

namespace App\Http\Requests\Api\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateRequestRemindersRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('request')) ?? false;
    }

    public function rules(): array
    {
        return [
            'reminder_schedule_override' => ['nullable', 'array'],
            'reminder_schedule_override.*' => ['integer', 'min:1', 'max:90'],
            'reminder_channels_override' => ['nullable', 'array'],
            'reminder_channels_override.*' => ['string', 'in:email,sms'],
            'escalation_after_days_override' => ['nullable', 'integer', 'min:1', 'max:180'],
            'escalation_recipient_override' => ['nullable', 'string', 'in:request_owner,admin'],
        ];
    }
}
