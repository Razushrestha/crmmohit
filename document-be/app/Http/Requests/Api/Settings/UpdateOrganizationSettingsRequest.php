<?php

namespace App\Http\Requests\Api\Settings;

use App\Domain\Enums\MessagingDriver;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOrganizationSettingsRequest extends FormRequest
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
        return [
            'settings' => ['required', 'array'],

            'settings.branding' => ['sometimes', 'array'],
            'settings.branding.logo_dark_url' => ['sometimes', 'nullable', 'string', 'max:500000'],
            'settings.branding.logo_light_url' => ['sometimes', 'nullable', 'string', 'max:500000'],
            'settings.branding.favicon_url' => ['sometimes', 'nullable', 'string', 'max:500000'],
            'settings.branding.title_text' => ['sometimes', 'nullable', 'string', 'max:120'],
            'settings.branding.footer_text' => ['sometimes', 'nullable', 'string', 'max:255'],
            'settings.branding.company_mobile' => ['sometimes', 'nullable', 'string', 'max:40'],
            'settings.branding.company_address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'settings.branding.theme_color' => [
                'sometimes',
                'nullable',
                'string',
                'regex:/^#(?:[0-9a-fA-F]{3}){1,2}$/',
            ],

            'settings.ui' => ['sometimes', 'array'],
            'settings.ui.sidebar_variant' => [
                'sometimes',
                'nullable',
                Rule::in(['inset', 'floating', 'minimal']),
            ],
            'settings.ui.sidebar_style' => [
                'sometimes',
                'nullable',
                Rule::in(['plain', 'colored', 'gradient']),
            ],
            'settings.ui.density' => [
                'sometimes',
                'nullable',
                Rule::in(['compact', 'comfortable', 'spacious']),
            ],
            'settings.ui.start_screen' => [
                'sometimes',
                'nullable',
                Rule::in(['dashboard', 'requests', 'templates', 'analytics']),
            ],

            'settings.email' => ['sometimes', 'array'],
            'settings.email.invitation_template' => [
                'sometimes',
                'nullable',
                Rule::in(['classic', 'modern', 'regular']),
            ],

            'settings.sms' => ['sometimes', 'array'],
            'settings.sms.invitation_template' => [
                'sometimes',
                'nullable',
                Rule::in(['short', 'standard', 'detailed']),
            ],

            'settings.documents' => ['sometimes', 'array'],
            'settings.documents.allow_portal_upload_after_due_at' => ['sometimes', 'boolean'],

            'settings.integrations' => ['sometimes', 'array'],
            'settings.integrations.twilio' => ['sometimes', 'array'],
            'settings.integrations.twilio.account_sid' => [
                'sometimes',
                'nullable',
                'string',
                'max:64',
                'regex:/^AC[a-fA-F0-9]{32}$/',
            ],
            'settings.integrations.twilio.from_number' => [
                'sometimes',
                'nullable',
                'string',
                'max:24',
                'regex:/^\+[1-9]\d{1,14}$/u',
            ],
            'settings.integrations.twilio.auth_token' => [
                'sometimes',
                'nullable',
                'string',
                'max:200',
            ],

            'settings.integrations.messaging' => ['sometimes', 'array'],
            'settings.integrations.messaging.is_configured' => ['sometimes', 'boolean'],
            'settings.integrations.messaging.driver' => [
                'sometimes',
                'nullable',
                'string',
                Rule::in(array_map(static fn (MessagingDriver $c) => $c->value, MessagingDriver::cases())),
            ],
            'settings.integrations.messaging.twilio' => ['sometimes', 'array'],
            'settings.integrations.messaging.twilio.account_sid' => [
                'sometimes', 'nullable', 'string', 'max:64', 'regex:/^AC[a-fA-F0-9]{32}$/',
            ],
            'settings.integrations.messaging.twilio.from_number' => [
                'sometimes', 'nullable', 'string', 'max:24', 'regex:/^\+[1-9]\d{1,14}$/u',
            ],
            'settings.integrations.messaging.twilio.auth_token' => ['sometimes', 'nullable', 'string', 'max:200'],

            'settings.integrations.messaging.clicksend' => ['sometimes', 'array'],
            'settings.integrations.messaging.clicksend.username' => ['sometimes', 'nullable', 'string', 'max:200'],
            'settings.integrations.messaging.clicksend.api_key' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'settings.integrations.messaging.clicksend.from_number' => [
                'sometimes', 'nullable', 'string', 'max:24', 'regex:/^\+[1-9]\d{1,14}$/u',
            ],

            'settings.integrations.messaging.telnyx' => ['sometimes', 'array'],
            'settings.integrations.messaging.telnyx.api_key' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'settings.integrations.messaging.telnyx.from_number' => [
                'sometimes', 'nullable', 'string', 'max:24', 'regex:/^\+[1-9]\d{1,14}$/u',
            ],
            'settings.integrations.messaging.telnyx.messaging_profile_id' => ['sometimes', 'nullable', 'string', 'max:200'],

            'settings.integrations.messaging.plivo' => ['sometimes', 'array'],
            'settings.integrations.messaging.plivo.auth_id' => ['sometimes', 'nullable', 'string', 'max:64'],
            'settings.integrations.messaging.plivo.from_number' => [
                'sometimes', 'nullable', 'string', 'max:24', 'regex:/^\+[1-9]\d{1,14}$/u',
            ],
            'settings.integrations.messaging.plivo.auth_token' => ['sometimes', 'nullable', 'string', 'max:200'],

            'settings.integrations.messaging.vonage' => ['sometimes', 'array'],
            'settings.integrations.messaging.vonage.api_key' => ['sometimes', 'nullable', 'string', 'max:200'],
            'settings.integrations.messaging.vonage.api_secret' => ['sometimes', 'nullable', 'string', 'max:200'],
            'settings.integrations.messaging.vonage.from_number' => [
                'sometimes', 'nullable', 'string', 'max:24', 'regex:/^\+[1-9]\d{1,14}$/u',
            ],

            'settings.integrations.messaging.messagebird' => ['sometimes', 'array'],
            'settings.integrations.messaging.messagebird.access_key' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'settings.integrations.messaging.messagebird.from_number' => [
                'sometimes', 'nullable', 'string', 'max:24', 'regex:/^\+[1-9]\d{1,14}$/u',
            ],

            'settings.integrations.messaging.sinch' => ['sometimes', 'array'],
            'settings.integrations.messaging.sinch.service_plan_id' => ['sometimes', 'nullable', 'string', 'max:120'],
            'settings.integrations.messaging.sinch.api_token' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'settings.integrations.messaging.sinch.api_host' => ['sometimes', 'nullable', 'string', 'max:200'],
            'settings.integrations.messaging.sinch.from_number' => [
                'sometimes', 'nullable', 'string', 'max:24', 'regex:/^\+[1-9]\d{1,14}$/u',
            ],
        ];
    }
}

