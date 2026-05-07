<?php

namespace App\Http\Requests\Api\Clients;

use App\Domain\Enums\AppPermission;
use Illuminate\Foundation\Http\FormRequest;

class PlaceClientCallRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can(AppPermission::RequestsUpdate->value) ?? false;
    }

    public function rules(): array
    {
        return [
            'phone' => ['required', 'string', 'regex:/^\+[1-9]\d{7,14}$/'],
            'name' => ['required', 'string', 'max:180'],
        ];
    }
}
