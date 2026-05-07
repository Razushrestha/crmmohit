<?php

namespace App\Services\Portal;

use App\Models\Organization;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Picks platform env Twilio or organisation settings (decrypted), if complete.
 *
 * @phpstan-type TwilioCreds array{account_sid: string, auth_token: string, from: string}
 */
final class TwilioConfigResolver
{
    /**
     * @return TwilioCreds|null
     */
    public function forOrganization(?Organization $organization, \Illuminate\Contracts\Config\Repository $config): ?array
    {
        if ($organization !== null) {
            $fromOrg = $this->fromOrganizationSettings($organization);
            if ($fromOrg !== null) {
                return $fromOrg;
            }
        }

        return $this->fromGlobalConfig($config);
    }

    public function isConfiguredFor(?Organization $organization, \Illuminate\Contracts\Config\Repository $config): bool
    {
        return $this->forOrganization($organization, $config) !== null;
    }

    /**
     * @return TwilioCreds|null
     */
    public function fromOrganizationSettings(Organization $organization): ?array
    {
        $settings = is_array($organization->settings) ? $organization->settings : [];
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
                'organization_id' => $organization->id,
            ]);

            return null;
        }

        if (trim($token) === '') {
            return null;
        }

        return [
            'account_sid' => $sid,
            'auth_token' => $token,
            'from' => $from,
        ];
    }

    /**
     * @return TwilioCreds|null
     */
    public function fromGlobalConfig(\Illuminate\Contracts\Config\Repository $config): ?array
    {
        $sid = (string) $config->get('smartdocs.twilio.sid', '');
        $token = (string) $config->get('smartdocs.twilio.token', '');
        $from = (string) $config->get('smartdocs.twilio.from', '');

        if ($sid === '' || $token === '' || $from === '') {
            return null;
        }

        return [
            'account_sid' => $sid,
            'auth_token' => $token,
            'from' => $from,
        ];
    }

    /**
     * @param  array{account_sid: string, auth_token: string, from_number: string}  $plain
     * @return array{account_sid: string, from_number: string, auth_token: string}
     */
    public function encryptForStorage(array $plain): array
    {
        return [
            'account_sid' => trim($plain['account_sid']),
            'from_number' => trim($plain['from_number']),
            'auth_token' => Crypt::encryptString($plain['auth_token']),
        ];
    }
}
