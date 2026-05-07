<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Enums\MessagingDriver;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Settings\VerifyOrganizationSmsRequest;
use App\Services\Portal\Messaging\SmsCredentialVerifier;
use App\Services\Portal\Messaging\SmsProviderException;
use Illuminate\Http\JsonResponse;
use Throwable;

class OrganizationSmsVerifyController
{
    use ApiResponse;

    public function __construct(
        private readonly SmsCredentialVerifier $verifier,
    ) {}

    public function __invoke(VerifyOrganizationSmsRequest $request): JsonResponse
    {
        if ($request->user()->organization === null) {
            return $this->failure(
                code: 'organization_required',
                message: 'You must belong to an organization.',
                status: 403,
            );
        }

        $v = $request->validated();
        $driver = MessagingDriver::from($v['driver']);
        $flat = $this->toPlainMap($driver, $v);

        try {
            $this->verifier->verify($driver, $flat);
        } catch (SmsProviderException $e) {
            return $this->failure(
                code: 'sms_verification_failed',
                message: 'Could not verify these credentials. Check the values and try again.',
                status: 422,
                details: ['exception' => $e->getMessage()],
            );
        } catch (Throwable $e) {
            return $this->failure(
                code: 'sms_verification_failed',
                message: 'Could not verify these credentials. Check the values and try again.',
                status: 422,
                details: ['exception' => $e->getMessage()],
            );
        }

        return $this->success(data: ['ok' => true]);
    }

    /**
     * @param  array<string, mixed>  $v
     * @return array<string, string>
     */
    private function toPlainMap(MessagingDriver $driver, array $v): array
    {
        $m = match ($driver) {
            MessagingDriver::Twilio => [
                'account_sid' => (string) $v['account_sid'],
                'auth_token' => (string) $v['auth_token'],
                'from_number' => (string) $v['from_number'],
            ],
            MessagingDriver::ClickSend => [
                'username' => (string) $v['username'],
                'api_key' => (string) $v['api_key'],
                'from_number' => (string) $v['from_number'],
            ],
            MessagingDriver::Telnyx => array_filter([
                'api_key' => (string) $v['api_key'],
                'from_number' => (string) $v['from_number'],
                'messaging_profile_id' => (string) ($v['messaging_profile_id'] ?? ''),
            ]),
            MessagingDriver::Plivo => [
                'auth_id' => (string) $v['auth_id'],
                'auth_token' => (string) $v['auth_token'],
                'from_number' => (string) $v['from_number'],
            ],
            MessagingDriver::Vonage => [
                'api_key' => (string) $v['api_key'],
                'api_secret' => (string) $v['api_secret'],
                'from_number' => (string) $v['from_number'],
            ],
            MessagingDriver::MessageBird => [
                'access_key' => (string) $v['access_key'],
                'from_number' => (string) $v['from_number'],
            ],
            MessagingDriver::Sinch => [
                'api_token' => (string) $v['api_token'],
                'service_plan_id' => (string) $v['service_plan_id'],
                'from_number' => (string) $v['from_number'],
                'api_host' => (string) ($v['api_host'] ?? 'us.sms.api.sinch.com') ?: 'us.sms.api.sinch.com',
            ],
        };
        $out = [];
        foreach ($m as $k => $val) {
            if (is_string($k) && $val !== '' && (string) $val !== '') {
                $out[$k] = (string) $val;
            }
        }

        return $out;
    }
}
