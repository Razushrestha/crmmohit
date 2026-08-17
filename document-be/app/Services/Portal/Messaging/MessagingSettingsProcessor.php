<?php

namespace App\Services\Portal\Messaging;

use App\Domain\Enums\MessagingDriver;
use Illuminate\Support\Facades\Crypt;

/**
 * Encrypts org messaging secrets and mirrors into legacy `integrations.twilio` when the driver is Twilio.
 */
final class MessagingSettingsProcessor
{
    /**
     * @param  array<string, mixed>  $incoming
     * @param  array<string, mixed>  $current
     * @return array<string, mixed>
     */
    public function processIncoming(array $incoming, array $current): array
    {
        $m = data_get($incoming, 'integrations.messaging');
        if (! is_array($m) || ! array_key_exists('driver', $m)) {
            return $incoming;
        }

        $driver = is_string($m['driver'] ?? null) && $m['driver'] !== ''
            ? (MessagingDriver::tryFrom($m['driver']) ?? null)
            : null;
        if ($driver === null) {
            return $incoming;
        }

        $curBlock = is_array(data_get($current, 'integrations.messaging.'.$driver->value))
            ? (array) data_get($current, 'integrations.messaging.'.$driver->value) : [];
        $next = is_array($m[$driver->value] ?? null) ? (array) $m[$driver->value] : [];

        $out = $m;
        $out['driver'] = $driver->value;
        $out[$driver->value] = match ($driver) {
            MessagingDriver::Twilio => $this->encTwilio($next, $curBlock),
            MessagingDriver::ClickSend => $this->encClickSend($next, $curBlock),
            MessagingDriver::Telnyx => $this->encTelnyx($next, $curBlock),
            MessagingDriver::Plivo => $this->encPlivo($next, $curBlock),
            MessagingDriver::Vonage => $this->encVonage($next, $curBlock),
            MessagingDriver::MessageBird => $this->encMessageBird($next, $curBlock),
            MessagingDriver::Sinch => $this->encSinch($next, $curBlock),
        };

        data_set($incoming, 'integrations.messaging', $out);

        if ($driver === MessagingDriver::Twilio) {
            $b = (array) ($out['twilio'] ?? []);
            data_set(
                $incoming,
                'integrations.twilio',
                [
                    'account_sid' => $b['account_sid'] ?? data_get($current, 'integrations.twilio.account_sid'),
                    'from_number' => $b['from_number'] ?? data_get($current, 'integrations.twilio.from_number'),
                    'auth_token' => $b['auth_token'] ?? data_get($current, 'integrations.twilio.auth_token'),
                ]
            );
        }

        return $incoming;
    }

    /**
     * @param  array<string, mixed>  $next
     * @param  array<string, mixed>  $cur
     * @return array<string, mixed>
     */
    private function encTwilio(array $next, array $cur): array
    {
        $sid = trim((string) ($next['account_sid'] ?? $cur['account_sid'] ?? '')) ?: null;
        $from = trim((string) ($next['from_number'] ?? $cur['from_number'] ?? '')) ?: null;
        $tok = $this->encField($next, $cur, 'auth_token');

        return array_filter(
            [
                'account_sid' => $sid,
                'from_number' => $from,
                'auth_token' => $tok,
            ],
            fn (mixed $v) => $v !== null
        );
    }

    /**
     * @param  array<string, mixed>  $next
     * @param  array<string, mixed>  $cur
     * @return array<string, mixed>
     */
    private function encClickSend(array $next, array $cur): array
    {
        $username = trim((string) ($next['username'] ?? $cur['username'] ?? '')) ?: null;
        $from = trim((string) ($next['from_number'] ?? $cur['from_number'] ?? '')) ?: null;
        $key = $this->encField($next, $cur, 'api_key');

        return array_filter(
            [
                'username' => $username,
                'from_number' => $from,
                'api_key' => $key,
            ],
            fn (mixed $v) => $v !== null
        );
    }

    /**
     * @param  array<string, mixed>  $next
     * @param  array<string, mixed>  $cur
     * @return array<string, mixed>
     */
    private function encTelnyx(array $next, array $cur): array
    {
        $from = trim((string) ($next['from_number'] ?? $cur['from_number'] ?? '')) ?: null;
        $key = $this->encField($next, $cur, 'api_key');
        $mp = trim((string) ($next['messaging_profile_id'] ?? $cur['messaging_profile_id'] ?? '')) ?: null;

        return array_filter(
            [
                'api_key' => $key,
                'from_number' => $from,
                'messaging_profile_id' => $mp,
            ],
            fn (mixed $v) => $v !== null && $v !== ''
        );
    }

    /**
     * @param  array<string, mixed>  $next
     * @param  array<string, mixed>  $cur
     * @return array<string, mixed>
     */
    private function encPlivo(array $next, array $cur): array
    {
        $id = trim((string) ($next['auth_id'] ?? $cur['auth_id'] ?? '')) ?: null;
        $from = trim((string) ($next['from_number'] ?? $cur['from_number'] ?? '')) ?: null;
        $token = $this->encField($next, $cur, 'auth_token');

        return array_filter(
            [
                'auth_id' => $id,
                'auth_token' => $token,
                'from_number' => $from,
            ],
            fn (mixed $v) => $v !== null
        );
    }

    /**
     * @param  array<string, mixed>  $next
     * @param  array<string, mixed>  $cur
     * @return array<string, mixed>
     */
    private function encVonage(array $next, array $cur): array
    {
        $key = trim((string) ($next['api_key'] ?? $cur['api_key'] ?? '')) ?: null;
        $from = trim((string) ($next['from_number'] ?? $cur['from_number'] ?? '')) ?: null;
        $sec = $this->encField($next, $cur, 'api_secret');

        return array_filter(
            [
                'api_key' => $key,
                'api_secret' => $sec,
                'from_number' => $from,
            ],
            fn (mixed $v) => $v !== null
        );
    }

    /**
     * @param  array<string, mixed>  $next
     * @param  array<string, mixed>  $cur
     * @return array<string, mixed>
     */
    private function encMessageBird(array $next, array $cur): array
    {
        $from = trim((string) ($next['from_number'] ?? $cur['from_number'] ?? '')) ?: null;
        $k = $this->encField($next, $cur, 'access_key');

        return array_filter(
            [
                'access_key' => $k,
                'from_number' => $from,
            ],
            fn (mixed $v) => $v !== null
        );
    }

    /**
     * @param  array<string, mixed>  $next
     * @param  array<string, mixed>  $cur
     * @return array<string, mixed>
     */
    private function encSinch(array $next, array $cur): array
    {
        $from = trim((string) ($next['from_number'] ?? $cur['from_number'] ?? '')) ?: null;
        $plan = trim((string) ($next['service_plan_id'] ?? $cur['service_plan_id'] ?? '')) ?: null;
        $host = trim((string) ($next['api_host'] ?? $cur['api_host'] ?? 'us.sms.api.sinch.com')) ?: 'us.sms.api.sinch.com';
        $tok = $this->encField($next, $cur, 'api_token');

        return array_filter(
            [
                'service_plan_id' => $plan,
                'api_token' => $tok,
                'api_host' => $host,
                'from_number' => $from,
            ],
            fn (mixed $v) => $v !== null
        );
    }

    /**
     * @param  array<string, mixed>  $next
     * @param  array<string, mixed>  $cur
     * @return string|null|mixed
     */
    private function encField(array $next, array $cur, string $key)
    {
        if (! array_key_exists($key, $next)) {
            return $cur[$key] ?? null;
        }
        $p = $next[$key];
        if (is_string($p) && trim($p) === '') {
            return null;
        }
        if ($p === null) {
            return $cur[$key] ?? null;
        }
        if (is_string($p) && trim($p) !== '') {
            return Crypt::encryptString(trim($p));
        }

        return $cur[$key] ?? null;
    }
}
