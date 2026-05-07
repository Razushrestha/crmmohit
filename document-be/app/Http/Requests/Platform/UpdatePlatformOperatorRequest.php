<?php

namespace App\Http\Requests\Platform;

use App\Domain\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UpdatePlatformOperatorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $roles = [
            UserRole::SystemOperator->value,
            UserRole::PlatformViewer->value,
            UserRole::PlatformAuditor->value,
        ];

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore(
                    $this->route('platformUser'),
                ),
            ],
            'password' => ['sometimes', 'nullable', 'string', 'confirmed', Password::defaults()],
            'role' => ['sometimes', 'nullable', 'string', Rule::in($roles)],
        ];
    }
}
