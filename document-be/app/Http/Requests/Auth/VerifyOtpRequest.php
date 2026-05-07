<?php

namespace App\Http\Requests\Auth;

use App\Domain\Enums\OtpChannel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VerifyOtpRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'channel' => ['nullable', Rule::enum(OtpChannel::class)],
            'identifier' => ['required', 'string', 'max:255'],
            'code' => ['required', 'string', 'size:'.(int) config('smartdocs.otp.code_length', 6)],
        ];
    }

    public function channel(): ?OtpChannel
    {
        $raw = $this->input('channel');

        return $raw !== null ? OtpChannel::from((string) $raw) : null;
    }

    public function identifier(): string
    {
        return trim((string) $this->input('identifier'));
    }

    public function code(): string
    {
        return trim((string) $this->input('code'));
    }
}
