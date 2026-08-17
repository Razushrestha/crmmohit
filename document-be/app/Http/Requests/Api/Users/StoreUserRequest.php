<?php

namespace App\Http\Requests\Api\Users;

use App\Domain\Enums\UserRole;
use App\Domain\Enums\UserType;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', User::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')],
            'phone' => ['nullable', 'string', 'max:32'],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
            'role' => [
                'required',
                'string',
                Rule::in([
                    UserRole::Admin->value,
                    UserRole::Broker->value,
                    UserRole::Operations->value,
                ]),
            ],
            'user_type' => ['sometimes', 'string', Rule::in([UserType::Internal->value])],
        ];
    }
}
