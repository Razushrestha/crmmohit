<?php

namespace App\Services\Portal\Messaging;

use App\Domain\Enums\MessagingDriver;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;
use Twilio\Rest\Client as TwilioClient;

/**
 * Sends SMS for a resolved {@see MessagingConfigResolver} package.
 */
final class SmsMessageSender
{
    /**
     * @param  array{
     *   driver: MessagingDriver,
     *   from: string,
     *   creds: array<string, string|bool|null>
     * }  $package
     */
    public function send(array $package, string $e164To, string $body): void
    {
        $driver = $package['driver'];
        $n = ltrim($e164To, ' \t\n\r\0\x0B');
        $to = (str_starts_with($n, '+')) ? $n : ('+'.preg_replace('/\D+/', '', $n) ?: $n);

        match ($driver) {
            MessagingDriver::Twilio => $this->sendTwilio($package['creds'], (string) $package['from'], (string) $to, $body),
            MessagingDriver::ClickSend => $this->sendClickSend($package['creds'], (string) $package['from'], (string) $to, $body),
            MessagingDriver::Telnyx => $this->sendTelnyx($package['creds'], (string) $package['from'], (string) $to, $body),
            MessagingDriver::Plivo => $this->sendPlivo($package['creds'], (string) $package['from'], (string) $to, $body),
            MessagingDriver::Vonage => $this->sendVonage($package['creds'], (string) $package['from'], (string) $to, $body),
            MessagingDriver::MessageBird => $this->sendMessageBird($package['creds'], (string) $package['from'], (string) $to, $body),
            MessagingDriver::Sinch => $this->sendSinch($package['creds'], (string) $package['from'], (string) $to, $body),
        };
    }

    /**
     * @param  array<string, string|bool|null>  $creds
     */
    private function sendTwilio(
        array $creds,
        string $from,
        string $to,
        string $body
    ): void {
        $client = new TwilioClient(
            (string) ($creds['account_sid'] ?? ''),
            (string) ($creds['auth_token'] ?? ''),
        );
        $client->messages->create($to, [
            'from' => $from,
            'body' => $body,
        ]);
    }

    /**
     * @param  array<string, string|bool|null>  $creds
     */
    private function sendClickSend(array $creds, string $from, string $to, string $body): void
    {
        $username = (string) ($creds['username'] ?? '');
        $apiKey = (string) ($creds['api_key'] ?? '');

        $response = Http::withBasicAuth($username, $apiKey)
            ->acceptJson()
            ->asJson()
            ->post('https://rest.clicksend.com/v3/sms/send', [
                'messages' => [[
                    'source' => 'smartdocs',
                    'from' => $from,
                    'to' => $to,
                    'body' => $body,
                ]],
            ]);

        if (! $response->successful()) {
            $this->throwOrLog('clicksend', (string) $to, (string) $response->body(), $response->status());
        }
    }

    /**
     * @param  array<string, string|bool|null>  $creds
     */
    private function sendTelnyx(array $creds, string $from, string $to, string $body): void
    {
        $key = (string) ($creds['api_key'] ?? '');
        $payload = [
            'from' => $from,
            'to' => $to,
            'text' => $body,
        ];
        if (! empty($creds['messaging_profile_id'] ?? null)) {
            $payload['messaging_profile_id'] = (string) $creds['messaging_profile_id'];
        }
        $response = Http::withToken($key)
            ->acceptJson()
            ->post('https://api.telnyx.com/v2/messages', $payload);
        if (! $response->successful()) {
            $this->throwOrLog('telnyx', (string) $to, (string) $response->body(), $response->status());
        }
    }

    /**
     * @param  array<string, string|bool|null>  $creds
     */
    private function sendPlivo(
        array $creds,
        string $from,
        string $to,
        string $body
    ): void {
        $id = (string) ($creds['auth_id'] ?? '');
        $url = "https://api.plivo.com/v1/Account/{$id}/Message/";
        $response = Http::withBasicAuth(
            (string) ($creds['auth_id'] ?? ''),
            (string) ($creds['auth_token'] ?? '')
        )
            ->acceptJson()
            ->asJson()
            ->post($url, [
                'src' => $from,
                'dst' => $to,
                'text' => $body,
            ]);
        if (! $response->ok()) {
            $this->throwOrLog('plivo', (string) $to, (string) $response->body(), $response->status());
        }
    }

    /**
     * @param  array<string, string|bool|null>  $creds
     */
    private function sendVonage(
        array $creds,
        string $from,
        string $to,
        string $body
    ): void {
        $key = (string) ($creds['api_key'] ?? '');
        $response = Http::asForm()->post('https://rest.nexmo.com/sms/json', [
            'api_key' => $key,
            'api_secret' => (string) ($creds['api_secret'] ?? ''),
            'to' => $to,
            'from' => $from,
            'text' => $body,
        ]);
        if (! $response->successful()) {
            $this->throwOrLog('vonage', (string) $to, (string) $response->body(), $response->status());
        }
        $json = $response->json();
        if (is_array($json)) {
            $st = data_get($json, 'messages.0.status');
            if ($st !== null && (string) $st !== '0') {
                $err = (string) (data_get($json, 'messages.0.error-text') ?? 'unknown');
                $this->throwOrLog('vonage', (string) $to, $err, $response->status());
            }
        }
    }

    /**
     * @param  array<string, string|bool|null>  $creds
     */
    private function sendMessageBird(
        array $creds,
        string $from,
        string $to,
        string $body
    ): void {
        $key = (string) ($creds['access_key'] ?? '');
        $response = Http::withHeaders([
            'Authorization' => 'AccessKey '.$key,
        ])->asJson()
            ->post('https://rest.messagebird.com/messages', [
                'recipients' => $to,
                'originator' => $from,
                'body' => $body,
            ]);
        if (! $response->successful()) {
            $this->throwOrLog('messagebird', (string) $to, (string) $response->body(), $response->status());
        }
    }

    /**
     * @param  array<string, string|bool|null>  $creds
     */
    private function sendSinch(
        array $creds,
        string $from,
        string $to,
        string $body
    ): void {
        $token = (string) ($creds['api_token'] ?? '');
        $servicePlan = (string) ($creds['service_plan_id'] ?? '');
        $host = (string) ($creds['api_host'] ?? 'us.sms.api.sinch.com');
        if ($host === '') {
            $host = 'us.sms.api.sinch.com';
        }
        if (! str_starts_with($host, 'https://') && ! str_starts_with($host, 'http://')) {
            $host = 'https://'.ltrim($host, '/');
        } else {
            $host = rtrim($host, '/');
        }
        $url = "{$host}/xms/v1/{$servicePlan}/batches";
        $response = Http::withToken($token)
            ->acceptJson()
            ->asJson()
            ->post($url, [
                'to' => [$to],
                'from' => $from,
                'body' => $body,
            ]);
        if (! $response->successful()) {
            $this->throwOrLog('sinch', (string) $to, (string) $response->body(), $response->status());
        }
    }

    private function throwOrLog(string $provider, string $to, string $message, int $status): never
    {
        Log::error("portal.sms.{$provider}_api_error", [
            'to' => $to,
            'status' => $status,
            'body' => $message,
        ]);
        throw new SmsProviderException("{$provider} error ({$status}): ".substr($message, 0, 200));
    }
}
