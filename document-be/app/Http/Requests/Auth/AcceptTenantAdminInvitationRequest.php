<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class AcceptTenantAdminInvitationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'token' => ['required', 'string', 'min:32', 'max:128'],
            'password' => ['required', 'string', 'confirmed', Password::min(8)],
        ];
    }

    public function token(): string
    {
        return trim((string) $this->input('token'));
    }

    public function password(): string
    {
        return (string) $this->input('password');
    }
}
