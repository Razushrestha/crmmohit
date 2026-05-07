<?php

namespace App\Services\Portal\Messaging;

use App\Domain\Enums\MessagingDriver;
use Illuminate\Support\Facades\Http;
use Twilio\Rest\Client as TwilioClient;

/**
 * One-shot credential checks (no message send); used from the org settings "Test" action.
 */
final class SmsCredentialVerifier
{
    /**
     * @param  array<string, string>  $input
     */
    public function verify(MessagingDriver $driver, array $input): void
    {
        match ($driver) {
            MessagingDriver::Twilio => $this->verifyTwilio($input),
            MessagingDriver::ClickSend => $this->verifyClickSend($input),
            MessagingDriver::Telnyx => $this->verifyTelnyx($input),
            MessagingDriver::Plivo => $this->verifyPlivo($input),
            MessagingDriver::Vonage => $this->verifyVonage($input),
            MessagingDriver::MessageBird => $this->verifyMessageBird($input),
            MessagingDriver::Sinch => $this->verifySinch($input),
        };
    }

    /**
     * @param  array<string, string>  $i
     */
    private function verifyTwilio(array $i): void
    {
        $client = new TwilioClient(
            (string) ($i['account_sid'] ?? ''),
            (string) ($i['auth_token'] ?? ''),
        );
        $sid = (string) ($i['account_sid'] ?? '');
        $client->api->v2010->accounts($sid)->fetch();
    }

    /**
     * @param  array<string, string>  $i
     */
    private function verifyClickSend(array $i): void
    {
        $r = Http::withBasicAuth(
            (string) ($i['username'] ?? ''),
            (string) ($i['api_key'] ?? '')
        )
            ->acceptJson()
            ->get('https://rest.clicksend.com/v3/account');
        if (! $r->successful()) {
            throw new SmsProviderException('Could not connect to ClickSend: '.$r->body());
        }
    }

    /**
     * @param  array<string, string>  $i
     */
    private function verifyTelnyx(array $i): void
    {
        $key = (string) ($i['api_key'] ?? '');
        $r = Http::withToken($key)
            ->acceptJson()
            ->get('https://api.telnyx.com/v2/phone_numbers', [
                'page[size]' => 1,
            ]);
        if (! $r->successful()) {
            throw new SmsProviderException('Could not connect to Telnyx: '.$r->body());
        }
    }

    /**
     * @param  array<string, string>  $i
     */
    private function verifyPlivo(array $i): void
    {
        $id = (string) ($i['auth_id'] ?? '');
        $r = Http::withBasicAuth(
            (string) ($i['auth_id'] ?? ''),
            (string) ($i['auth_token'] ?? '')
        )
            ->acceptJson()
            ->get("https://api.plivo.com/v1/Account/{$id}/");
        if (! $r->successful()) {
            throw new SmsProviderException('Could not connect to Plivo: '.$r->body());
        }
    }

    /**
     * @param  array<string, string>  $i
     */
    private function verifyVonage(array $i): void
    {
        $r = Http::get('https://rest.nexmo.com/account/get-balance', [
            'api_key' => (string) ($i['api_key'] ?? ''),
            'api_secret' => (string) ($i['api_secret'] ?? ''),
        ]);
        if (! $r->successful()) {
            throw new SmsProviderException('Could not connect to Vonage: '.$r->body());
        }
    }

    /**
     * @param  array<string, string>  $i
     */
    private function verifyMessageBird(array $i): void
    {
        $key = (string) ($i['access_key'] ?? '');
        $r = Http::withHeaders(['Authorization' => 'AccessKey '.$key])
            ->get('https://rest.messagebird.com/balance');
        if (! $r->successful()) {
            throw new SmsProviderException('Could not connect to MessageBird: '.$r->body());
        }
    }

    /**
     * @param  array<string, string>  $i
     */
    private function verifySinch(array $i): void
    {
        $host = (string) ($i['api_host'] ?? 'us.sms.api.sinch.com');
        if ($host === '') {
            $host = 'us.sms.api.sinch.com';
        }
        if (! str_starts_with($host, 'https://') && ! str_starts_with($host, 'http://')) {
            $host = 'https://'.ltrim($host, '/');
        } else {
            $host = rtrim($host, '/');
        }
        $plan = (string) ($i['service_plan_id'] ?? '');
        $token = (string) ($i['api_token'] ?? '');
        $r = Http::withToken($token)
            ->acceptJson()
            ->get("{$host}/xms/v1/{$plan}/batches", [
                'page' => 0,
                'page_size' => 1,
            ]);
        $s = $r->status();
        if ($s === 401 || $s === 403) {
            throw new SmsProviderException('Sinch: invalid API token or no access to this service plan.');
        }
        if ($s === 404) {
            throw new SmsProviderException('Sinch: check service plan id, region host, and token.');
        }
        if (! $r->ok()) {
            throw new SmsProviderException('Could not connect to Sinch: '.$r->body());
        }
    }
}
