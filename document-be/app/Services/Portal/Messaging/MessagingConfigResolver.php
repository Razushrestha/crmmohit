<?php

namespace App\Services\Portal\Messaging;

use App\Domain\Enums\MessagingDriver;
use App\Models\Organization;
use Illuminate\Contracts\Config\Repository;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Resolves org-stored or platform env SMS credentials for all supported providers.
 * Legacy: {@see Organization::$settings} `integrations.twilio` (driver implied twilio).
 *
 * @phpstan-type MessagingPackage array{
 *   driver: MessagingDriver,
 *   from: string,
 *   creds: array<string, string|bool|null>
 * }
 */
final class MessagingConfigResolver
{
    public function isConfiguredFor(?Organization $organization, Repository $config): bool
    {
        return $this->resolve($organization, $config) !== null;
    }

    /**
     * @return MessagingPackage|null
     */
    public function resolve(?Organization $organization, Repository $config): ?array
    {
        if ($organization !== null) {
            $fromOrg = $this->fromOrganizationSettings($organization, $config);
            if ($fromOrg !== null) {
                return $fromOrg;
            }
        }

        return $this->fromGlobalConfig($config);
    }

    /**
     * @return MessagingPackage|null
     */
    public function fromOrganizationSettings(Organization $organization, Repository $config): ?array
    {
        $settings = is_array($organization->settings) ? $organization->settings : [];

        $messaging = data_get($settings, 'integrations.messaging');
        if (is_array($messaging) && is_string($messaging['driver'] ?? null) && $messaging['driver'] !== '') {
            $driver = MessagingDriver::tryFrom($messaging['driver']);
            if ($driver === null) {
                return $this->fromLegacyTwilioBlock($settings);
            }
            $pkg = $this->hydrateFromMessagingBlock($messaging, $driver, (int) $organization->id);
            if ($pkg !== null) {
                return $pkg;
            }
        }

        return $this->fromLegacyTwilioBlock($settings);
    }

    /**
     * @param  array<string, mixed>  $settings
     * @return MessagingPackage|null
     */
    private function fromLegacyTwilioBlock(array $settings, ?int $orgId = null): ?array
    {
        $sid = (string) data_get($settings, 'integrations.twilio.account_sid', '');
        $from = (string) data_get($settings, 'integrations.twilio.from_number', '');
        $encrypted = data_get($settings, 'integrations.twilio.auth_token');

        if ($sid === '' || $from === '' || ! is_string($encrypted) || $encrypted === '') {
            return null;
        }

        try {
            $token = Crypt::decryptString($encrypted);
        } catch (Throwable) {
            Log::warning('integrations.twilio.decrypt_failed', [
                'organization_id' => $orgId,
            ]);

            return null;
        }

        if (trim($token) === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::Twilio,
            'from' => $from,
            'creds' => [
                'account_sid' => $sid,
                'auth_token' => $token,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $messaging
     * @return MessagingPackage|null
     */
    private function hydrateFromMessagingBlock(
        array $messaging,
        MessagingDriver $driver,
        int $orgId
    ): ?array {
        $key = $driver->value;
        $block = is_array($messaging[$key] ?? null) ? $messaging[$key] : [];

        return match ($driver) {
            MessagingDriver::Twilio => $this->hydrateTwilio($block, $orgId),
            MessagingDriver::ClickSend => $this->hydrateClickSend($block, $orgId),
            MessagingDriver::Telnyx => $this->hydrateTelnyx($block, $orgId),
            MessagingDriver::Plivo => $this->hydratePlivo($block, $orgId),
            MessagingDriver::Vonage => $this->hydrateVonage($block, $orgId),
            MessagingDriver::MessageBird => $this->hydrateMessageBird($block, $orgId),
            MessagingDriver::Sinch => $this->hydrateSinch($block, $orgId),
        };
    }

    /**
     * @param  array<string, mixed>  $block
     * @return MessagingPackage|null
     */
    private function hydrateTwilio(array $block, int $orgId): ?array
    {
        $sid = trim((string) ($block['account_sid'] ?? ''));
        $from = trim((string) ($block['from_number'] ?? ''));
        if ($sid === '' || $from === '') {
            return null;
        }
        $token = $this->decryptStringOrNull($block['auth_token'] ?? null, 'twilio', $orgId);
        if ($token === null || $token === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::Twilio,
            'from' => $from,
            'creds' => [
                'account_sid' => $sid,
                'auth_token' => $token,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $block
     * @return MessagingPackage|null
     */
    private function hydrateClickSend(array $block, int $orgId): ?array
    {
        $username = trim((string) ($block['username'] ?? ''));
        $from = trim((string) ($block['from_number'] ?? ''));
        if ($username === '' || $from === '') {
            return null;
        }
        $apiKey = $this->decryptStringOrNull($block['api_key'] ?? null, 'clicksend', $orgId);
        if ($apiKey === null || $apiKey === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::ClickSend,
            'from' => $from,
            'creds' => [
                'username' => $username,
                'api_key' => $apiKey,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $block
     * @return MessagingPackage|null
     */
    private function hydrateTelnyx(array $block, int $orgId): ?array
    {
        $key = $this->decryptStringOrNull($block['api_key'] ?? null, 'telnyx', $orgId);
        $from = trim((string) ($block['from_number'] ?? ''));
        if ($key === null || $key === '' || $from === '') {
            return null;
        }
        $messagingProfile = trim((string) ($block['messaging_profile_id'] ?? ''));
        $creds = [
            'api_key' => $key,
        ];
        if ($messagingProfile !== '') {
            $creds['messaging_profile_id'] = $messagingProfile;
        }

        return [
            'driver' => MessagingDriver::Telnyx,
            'from' => $from,
            'creds' => $creds,
        ];
    }

    /**
     * @param  array<string, mixed>  $block
     * @return MessagingPackage|null
     */
    private function hydratePlivo(array $block, int $orgId): ?array
    {
        $authId = trim((string) ($block['auth_id'] ?? ''));
        $from = trim((string) ($block['from_number'] ?? ''));
        if ($authId === '' || $from === '') {
            return null;
        }
        $authToken = $this->decryptStringOrNull($block['auth_token'] ?? null, 'plivo', $orgId);
        if ($authToken === null || $authToken === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::Plivo,
            'from' => $from,
            'creds' => [
                'auth_id' => $authId,
                'auth_token' => $authToken,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $block
     * @return MessagingPackage|null
     */
    private function hydrateVonage(array $block, int $orgId): ?array
    {
        $apiKey = trim((string) ($block['api_key'] ?? ''));
        $from = trim((string) ($block['from_number'] ?? ''));
        if ($apiKey === '' || $from === '') {
            return null;
        }
        $apiSecret = $this->decryptStringOrNull($block['api_secret'] ?? null, 'vonage', $orgId);
        if ($apiSecret === null || $apiSecret === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::Vonage,
            'from' => $from,
            'creds' => [
                'api_key' => $apiKey,
                'api_secret' => $apiSecret,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $block
     * @return MessagingPackage|null
     */
    private function hydrateMessageBird(array $block, int $orgId): ?array
    {
        $key = $this->decryptStringOrNull($block['access_key'] ?? null, 'messagebird', $orgId);
        $from = trim((string) ($block['from_number'] ?? ''));
        if ($key === null || $key === '' || $from === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::MessageBird,
            'from' => $from,
            'creds' => [
                'access_key' => $key,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $block
     * @return MessagingPackage|null
     */
    private function hydrateSinch(array $block, int $orgId): ?array
    {
        $plan = trim((string) ($block['service_plan_id'] ?? ''));
        $from = trim((string) ($block['from_number'] ?? ''));
        $apiHost = trim((string) ($block['api_host'] ?? 'us.sms.api.sinch.com'));
        if ($apiHost === '') {
            $apiHost = 'us.sms.api.sinch.com';
        }
        if ($plan === '' || $from === '') {
            return null;
        }
        $token = $this->decryptStringOrNull($block['api_token'] ?? null, 'sinch', $orgId);
        if ($token === null || $token === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::Sinch,
            'from' => $from,
            'creds' => [
                'service_plan_id' => $plan,
                'api_token' => $token,
                'api_host' => $apiHost,
            ],
        ];
    }

    private function decryptStringOrNull(mixed $val, string $type, int $orgId): ?string
    {
        if (! is_string($val) || $val === '') {
            return null;
        }
        try {
            return Crypt::decryptString($val);
        } catch (Throwable) {
            Log::warning("integrations.{$type}.decrypt_failed", [
                'organization_id' => $orgId,
            ]);

            return null;
        }
    }

    /**
     * @return MessagingPackage|null
     */
    public function fromGlobalConfig(Repository $config): ?array
    {
        $driver = MessagingDriver::tryFrom(
            (string) $config->get('smartdocs.messaging.default_driver', 'twilio')
        ) ?? MessagingDriver::Twilio;

        $pkg = match ($driver) {
            MessagingDriver::Twilio => $this->globalTwilio($config),
            MessagingDriver::ClickSend => $this->globalClickSend($config),
            MessagingDriver::Telnyx => $this->globalTelnyx($config),
            MessagingDriver::Plivo => $this->globalPlivo($config),
            MessagingDriver::Vonage => $this->globalVonage($config),
            MessagingDriver::MessageBird => $this->globalMessageBird($config),
            MessagingDriver::Sinch => $this->globalSinch($config),
        };
        if ($pkg !== null) {
            return $pkg;
        }

        return $this->globalTwilio($config);
    }

    private function globalClickSend(Repository $config): ?array
    {
        $username = (string) $config->get('smartdocs.messaging.clicksend.username', '');
        $apiKey = (string) $config->get('smartdocs.messaging.clicksend.api_key', '');
        $from = (string) $config->get('smartdocs.messaging.clicksend.from', '');
        if ($username === '' || $apiKey === '' || $from === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::ClickSend,
            'from' => $from,
            'creds' => [
                'username' => $username,
                'api_key' => $apiKey,
            ],
        ];
    }

    private function globalTwilio(Repository $config): ?array
    {
        $sid = (string) $config->get('smartdocs.twilio.sid', '');
        $token = (string) $config->get('smartdocs.twilio.token', '');
        $from = (string) $config->get('smartdocs.twilio.from', '');

        if ($sid === '' || $token === '' || $from === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::Twilio,
            'from' => $from,
            'creds' => [
                'account_sid' => $sid,
                'auth_token' => $token,
            ],
        ];
    }

    private function globalTelnyx(Repository $config): ?array
    {
        $key = (string) $config->get('smartdocs.messaging.telnyx.api_key', '');
        $from = (string) $config->get('smartdocs.messaging.telnyx.from', '');
        if ($key === '' || $from === '') {
            return null;
        }
        $creds = [
            'api_key' => $key,
        ];
        $mp = (string) $config->get('smartdocs.messaging.telnyx.messaging_profile_id', '');
        if ($mp !== '') {
            $creds['messaging_profile_id'] = $mp;
        }

        return [
            'driver' => MessagingDriver::Telnyx,
            'from' => $from,
            'creds' => $creds,
        ];
    }

    private function globalPlivo(Repository $config): ?array
    {
        $id = (string) $config->get('smartdocs.messaging.plivo.auth_id', '');
        $token = (string) $config->get('smartdocs.messaging.plivo.auth_token', '');
        $from = (string) $config->get('smartdocs.messaging.plivo.from', '');
        if ($id === '' || $token === '' || $from === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::Plivo,
            'from' => $from,
            'creds' => [
                'auth_id' => $id,
                'auth_token' => $token,
            ],
        ];
    }

    private function globalVonage(Repository $config): ?array
    {
        $key = (string) $config->get('smartdocs.messaging.vonage.api_key', '');
        $secret = (string) $config->get('smartdocs.messaging.vonage.api_secret', '');
        $from = (string) $config->get('smartdocs.messaging.vonage.from', '');
        if ($key === '' || $secret === '' || $from === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::Vonage,
            'from' => $from,
            'creds' => [
                'api_key' => $key,
                'api_secret' => $secret,
            ],
        ];
    }

    private function globalMessageBird(Repository $config): ?array
    {
        $key = (string) $config->get('smartdocs.messaging.messagebird.access_key', '');
        $from = (string) $config->get('smartdocs.messaging.messagebird.from', '');
        if ($key === '' || $from === '') {
            return null;
        }

        return [
            'driver' => MessagingDriver::MessageBird,
            'from' => $from,
            'creds' => [
                'access_key' => $key,
            ],
        ];
    }

    private function globalSinch(Repository $config): ?array
    {
        $token = (string) $config->get('smartdocs.messaging.sinch.api_token', '');
        $plan = (string) $config->get('smartdocs.messaging.sinch.service_plan_id', '');
        $from = (string) $config->get('smartdocs.messaging.sinch.from', '');
        $host = (string) $config->get('smartdocs.messaging.sinch.api_host', 'us.sms.api.sinch.com');
        if ($token === '' || $plan === '' || $from === '') {
            return null;
        }
        if ($host === '') {
            $host = 'us.sms.api.sinch.com';
        }

        return [
            'driver' => MessagingDriver::Sinch,
            'from' => $from,
            'creds' => [
                'api_token' => $token,
                'service_plan_id' => $plan,
                'api_host' => $host,
            ],
        ];
    }
}
