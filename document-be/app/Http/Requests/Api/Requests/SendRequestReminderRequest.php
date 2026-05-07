<?php

namespace App\Http\Requests\Api\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SendRequestReminderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('sendReminder', $this->route('request')) ?? false;
    }

    public function rules(): array
    {
        return [
            'channels' => ['required', 'array', 'min:1'],
            'channels.*' => ['string', 'in:email,sms'],
        ];
    }
}
