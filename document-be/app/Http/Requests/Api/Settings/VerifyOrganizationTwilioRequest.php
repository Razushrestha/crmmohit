<?php

namespace App\Http\Requests\Api\Settings;

use Illuminate\Foundation\Http\FormRequest;

class VerifyOrganizationTwilioRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'account_sid' => [
                'required',
                'string',
                'max:64',
                'regex:/^AC[a-fA-F0-9]{32}$/',
            ],
            'auth_token' => [
                'required',
                'string',
                'min:8',
                'max:200',
            ],
            'from_number' => [
                'required',
                'string',
                'max:24',
                'regex:/^\+[1-9]\d{1,14}$/u',
            ],
        ];
    }
}
