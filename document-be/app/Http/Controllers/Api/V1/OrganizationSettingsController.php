<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Enums\MessagingDriver;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Settings\UpdateOrganizationSettingsRequest;
use App\Models\Organization;
use App\Services\Portal\Messaging\MessagingConfigResolver;
use App\Services\Portal\Messaging\MessagingSettingsProcessor;
use App\Services\Portal\TwilioConfigResolver;
use Illuminate\Contracts\Config\Repository;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrganizationSettingsController
{
    use ApiResponse;

    public function __construct(
        private readonly Repository $config,
        private readonly MessagingConfigResolver $messagingConfig,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $organization = $request->user()->organization;
        if ($organization === null) {
            return $this->failure(
                code: 'organization_required',
                message: 'You must belong to an organization.',
                status: 403,
            );
        }

        return $this->success(data: [
            'organization_id' => $organization->uuid,
            'business_type' => $organization->business_type,
            'settings' => $this->resolvedSettings(
                $organization,
                is_array($organization->settings) ? $organization->settings : [],
                (string) $organization->name
            ),
        ]);
    }

    public function update(UpdateOrganizationSettingsRequest $request): JsonResponse
    {
        $organization = $request->user()->organization;
        if ($organization === null) {
            return $this->failure(
                code: 'organization_required',
                message: 'You must belong to an organization.',
                status: 403,
            );
        }

        $current = is_array($organization->settings) ? $organization->settings : [];
        $incoming = (array) $request->validated('settings');
        $incoming = $this->processTwilioIncoming(
            $incoming,
            $current,
            app(TwilioConfigResolver::class),
        );
        $incoming = app(MessagingSettingsProcessor::class)->processIncoming($incoming, $current);
        $organization->settings = array_replace_recursive($current, $incoming);
        $organization->save();

        return $this->success(data: [
            'organization_id' => $organization->uuid,
            'business_type' => $organization->business_type,
            'settings' => $this->resolvedSettings(
                $organization,
                is_array($organization->settings) ? $organization->settings : [],
                (string) $organization->name
            ),
        ]);
    }

    /**
     * @param  array<string, mixed>  $incoming
     * @param  array<string, mixed>  $current
     * @return array<string, mixed>
     */
    private function processTwilioIncoming(array $incoming, array $current, TwilioConfigResolver $twilioConfig): array
    {
        $tw = data_get($incoming, 'integrations.twilio');
        if (! is_array($tw) || ! array_key_exists('auth_token', $tw)) {
            return $incoming;
        }
        $plain = $tw['auth_token'];
        if ($plain === null || (is_string($plain) && trim($plain) === '')) {
            data_set($incoming, 'integrations.twilio.auth_token', null);

            return $incoming;
        }
        if (! is_string($plain) || $plain === '') {
            return $incoming;
        }
        $accountSid = (string) (data_get($tw, 'account_sid') ?? data_get($current, 'integrations.twilio.account_sid', ''));
        $from = (string) (data_get($tw, 'from_number') ?? data_get($current, 'integrations.twilio.from_number', ''));
        if ($accountSid === '' || $from === '') {
            return $incoming;
        }
        $encrypted = $twilioConfig->encryptForStorage([
            'account_sid' => $accountSid,
            'from_number' => $from,
            'auth_token' => $plain,
        ]);
        data_set($incoming, 'integrations.twilio.account_sid', $encrypted['account_sid']);
        data_set($incoming, 'integrations.twilio.from_number', $encrypted['from_number']);
        data_set($incoming, 'integrations.twilio.auth_token', $encrypted['auth_token']);

        return $incoming;
    }

    /**
     * @param  array<string, mixed>  $raw
     * @return array<string, mixed>
     */
    private function resolvedSettings(Organization $organization, array $raw, string $orgName): array
    {
        $defaults = [
            'branding' => [
                'logo_dark_url' => null,
                'logo_light_url' => null,
                'favicon_url' => null,
                'title_text' => $orgName,
                'footer_text' => null,
                'company_mobile' => null,
                'company_address' => null,
                'theme_color' => '#686FB1',
            ],
            'ui' => [
                'sidebar_variant' => 'inset',
                'sidebar_style' => 'plain',
                'density' => 'comfortable',
                'start_screen' => 'dashboard',
            ],
            'email' => [
                'invitation_template' => 'classic',
            ],
            'sms' => [
                'invitation_template' => 'standard',
            ],
            'documents' => [
                'allow_portal_upload_after_due_at' => true,
            ],
        ];

        $merged = array_replace_recursive($defaults, $raw);
        $rawTw = is_array(data_get($raw, 'integrations.twilio')) ? data_get($raw, 'integrations.twilio') : [];
        $enc = is_array($rawTw) && array_key_exists('auth_token', $rawTw) ? $rawTw['auth_token'] : null;
        $hasToken = is_string($enc) && $enc !== '';
        $merged['integrations'] = $merged['integrations'] ?? [];
        $merged['integrations']['twilio'] = [
            'account_sid' => is_array($rawTw) && ($rawTw['account_sid'] ?? null) ? $rawTw['account_sid'] : null,
            'from_number' => is_array($rawTw) && ($rawTw['from_number'] ?? null) ? $rawTw['from_number'] : null,
            'is_configured' => $hasToken
                && ! empty($rawTw['account_sid'] ?? null)
                && ! empty($rawTw['from_number'] ?? null),
        ];
        $merged['integrations']['messaging'] = $this->messagingSettingsForResponse($organization, $raw);

        return $merged;
    }

    /**
     * @param  array<string, mixed>  $raw
     * @return array<string, mixed>
     */
    private function messagingSettingsForResponse(Organization $organization, array $raw): array
    {
        $m = is_array(data_get($raw, 'integrations.messaging')) ? (array) data_get($raw, 'integrations.messaging') : null;
        $d = (is_array($m) && is_string($m['driver'] ?? null) && $m['driver'] !== ''
            && ($tmp = MessagingDriver::tryFrom((string) $m['driver'])) !== null
        )
            ? $tmp
            : $this->inferDriverFromStorage($m, $raw);

        $isConfigured = $this->messagingConfig->isConfiguredFor($organization, $this->config);
        if ($d === null) {
            return [
                'driver' => null,
                'is_configured' => $isConfigured,
            ];
        }

        $b = (is_array($m) && is_array($m[$d->value] ?? null)) ? (array) $m[$d->value] : null;
        if ($b === null && $d === MessagingDriver::Twilio) {
            $b = is_array(data_get($raw, 'integrations.twilio')) ? (array) data_get($raw, 'integrations.twilio') : null;
        }

        $public = $this->stripSensitiveMessagingBlock($d, $b);

        $out = [
            'driver' => $d->value,
            'is_configured' => $isConfigured,
        ];
        if ($public !== null) {
            $out[$d->value] = $public;
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>|null  $m
     * @param  array<string, mixed>  $raw
     */
    private function inferDriverFromStorage(?array $m, array $raw): ?MessagingDriver
    {
        if ($m !== null && is_string($m['driver'] ?? null) && ($d = MessagingDriver::tryFrom((string) $m['driver'])) !== null) {
            return $d;
        }
        $t = is_array(data_get($raw, 'integrations.twilio')) ? (array) data_get($raw, 'integrations.twilio') : null;
        if (is_string($t['auth_token'] ?? null) && $t['auth_token'] !== '' && ! empty($t['account_sid'] ?? null) && ! empty($t['from_number'] ?? null)) {
            return MessagingDriver::Twilio;
        }

        return null;
    }

    /**
     * @param  array<string, mixed>|null  $block
     * @return array<string, mixed>|null
     */
    private function stripSensitiveMessagingBlock(MessagingDriver $driver, ?array $block): ?array
    {
        if ($block === null) {
            return null;
        }
        $copy = $block;
        foreach ($this->secretFieldNames($driver) as $k) {
            if (array_key_exists($k, $copy)) {
                unset($copy[$k]);
            }
        }

        return $copy === [] ? null : $copy;
    }

    /**
     * @return list<string>
     */
    private function secretFieldNames(MessagingDriver $driver): array
    {
        return match ($driver) {
            MessagingDriver::Twilio => ['auth_token'],
            MessagingDriver::ClickSend => ['api_key'],
            MessagingDriver::Telnyx => ['api_key'],
            MessagingDriver::Plivo => ['auth_token'],
            MessagingDriver::Vonage => ['api_secret'],
            MessagingDriver::MessageBird => ['access_key'],
            MessagingDriver::Sinch => ['api_token'],
        };
    }
}
