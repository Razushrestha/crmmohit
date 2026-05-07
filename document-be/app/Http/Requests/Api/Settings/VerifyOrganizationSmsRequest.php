<?php

namespace App\Http\Requests\Api\Settings;

use App\Domain\Enums\MessagingDriver;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VerifyOrganizationSmsRequest extends FormRequest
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
        $d = (string) $this->input('driver', '');
        if ($d === '' || $d === '0') {
            return [
                'driver' => ['required', Rule::enum(MessagingDriver::class)],
            ];
        }
        if (MessagingDriver::tryFrom($d) === null) {
            return [
                'driver' => ['required', Rule::in(array_map(
                    static fn (MessagingDriver $c) => $c->value,
                    MessagingDriver::cases()
                ))],
            ];
        }
        $driver = MessagingDriver::from($d);

        $base = [
            'driver' => ['required', Rule::enum(MessagingDriver::class)],
            'from_number' => [
                'required',
                'string',
                'max:24',
                'regex:/^\+[1-9]\d{1,14}$/u',
            ],
        ];

        return $base + match ($driver) {
            MessagingDriver::Twilio => [
                'account_sid' => [
                    'required',
                    'string',
                    'max:64',
                    'regex:/^AC[a-fA-F0-9]{32}$/',
                ],
                'auth_token' => ['required', 'string', 'min:8', 'max:200'],
            ],
            MessagingDriver::ClickSend => [
                'username' => ['required', 'string', 'max:200'],
                'api_key' => ['required', 'string', 'min:8', 'max:500'],
            ],
            MessagingDriver::Telnyx => [
                'api_key' => ['required', 'string', 'min:8', 'max:500'],
                'messaging_profile_id' => ['nullable', 'string', 'max:200'],
            ],
            MessagingDriver::Plivo => [
                'auth_id' => ['required', 'string', 'max:64'],
                'auth_token' => ['required', 'string', 'min:8', 'max:200'],
            ],
            MessagingDriver::Vonage => [
                'api_key' => ['required', 'string', 'max:64'],
                'api_secret' => ['required', 'string', 'min:8', 'max:200'],
            ],
            MessagingDriver::MessageBird => [
                'access_key' => ['required', 'string', 'min:8', 'max:200'],
            ],
            MessagingDriver::Sinch => [
                'api_token' => ['required', 'string', 'min:8', 'max:500'],
                'service_plan_id' => ['required', 'string', 'max:120'],
                'api_host' => ['nullable', 'string', 'max:200'],
            ],
        };
    }
}
