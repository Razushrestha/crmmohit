<?php

namespace App\Http\Requests\Api\Me;

use Illuminate\Foundation\Http\FormRequest;

class UpdateMeRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if ($this->has('phone') && is_string($this->input('phone'))) {
            $trimmed = trim($this->input('phone'));
            $this->merge(['phone' => $trimmed === '' ? null : $trimmed]);
        }
        if ($this->has('contact_email') && is_string($this->input('contact_email'))) {
            $trimmed = trim($this->input('contact_email'));
            $this->merge(['contact_email' => $trimmed === '' ? null : $trimmed]);
        }
        if (! $this->has('notify_copy_to_contact')) {
            $u = $this->user();
            $this->merge([
                'notify_copy_to_contact' => $u?->notify_copy_to_contact ?? true,
            ]);
        }
    }

    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('updateProfile', $user);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:1', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32', 'regex:/^[\d+\-\s().]*$/u'],
            'contact_email' => ['sometimes', 'nullable', 'string', 'lowercase', 'max:255', 'email:filter'],
            'notify_copy_to_contact' => ['required', 'boolean'],
        ];
    }

    public function name(): string
    {
        return (string) $this->validated('name');
    }

    public function phone(): ?string
    {
        $value = $this->validated('phone');

        if ($value === null || $value === '') {
            return null;
        }

        return (string) $value;
    }

    public function contactEmail(): ?string
    {
        $value = $this->validated('contact_email');
        if ($value === null || $value === '') {
            return null;
        }

        return (string) $value;
    }

    public function notifyCopyToContact(): bool
    {
        return (bool) $this->validated('notify_copy_to_contact');
    }
}
