<?php

namespace App\Http\Requests\Portal;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PortalOtpStartRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'channel' => ['required', 'string', Rule::in(['email', 'sms'])],
            /** Optional: when omitted, the on-file email/phone for this request is used (portal UX). */
            'value' => ['nullable', 'string', 'max:255'],
        ];
    }
}
