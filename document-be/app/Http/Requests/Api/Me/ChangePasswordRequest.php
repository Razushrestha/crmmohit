<?php

namespace App\Http\Requests\Api\Me;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class ChangePasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('changePassword', $user);
    }

    public function rules(): array
    {
        // Current password is verified in {@see ChangeUserPassword} (Hash::check) so
        // it works the same for Sanctum API tokens and does not depend on a session guard.
        return [
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ];
    }
}
