<?php

namespace App\Http\Requests\Auth;

use App\Domain\Enums\OtpChannel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RequestOtpRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'channel' => ['required', Rule::enum(OtpChannel::class)],
            'identifier' => ['required', 'string', 'max:255'],
        ];
    }

    public function channel(): OtpChannel
    {
        return OtpChannel::from((string) $this->input('channel'));
    }

    public function identifier(): string
    {
        return trim((string) $this->input('identifier'));
    }
}
