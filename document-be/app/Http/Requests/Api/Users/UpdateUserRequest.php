<?php

namespace App\Http\Requests\Api\Users;

use App\Domain\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        $member = $this->route('member');

        return $this->user()?->can('update', $member) ?? false;
    }

    public function rules(): array
    {
        /** @var User|null $member */
        $member = $this->route('member');

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($member),
            ],
            'phone' => ['sometimes', 'nullable', 'string', 'max:32'],
            'password' => ['sometimes', 'nullable', 'string', 'confirmed', Password::defaults()],
            'role' => [
                'sometimes',
                'string',
                Rule::in([
                    UserRole::Admin->value,
                    UserRole::Broker->value,
                    UserRole::Operations->value,
                ]),
            ],
        ];
    }
}
