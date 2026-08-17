<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Enums\MessagingDriver;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Settings\VerifyOrganizationTwilioRequest;
use App\Services\Portal\Messaging\SmsCredentialVerifier;
use App\Services\Portal\Messaging\SmsProviderException;
use Illuminate\Http\JsonResponse;
use Throwable;

/**
 * Backwards compatible Twilio-only verify. Prefer {@see OrganizationSmsVerifyController}.
 */
class OrganizationTwilioVerifyController
{
    use ApiResponse;

    public function __construct(
        private readonly SmsCredentialVerifier $verifier,
    ) {}

    public function __invoke(VerifyOrganizationTwilioRequest $request): JsonResponse
    {
        if ($request->user()->organization === null) {
            return $this->failure(
                code: 'organization_required',
                message: 'You must belong to an organization.',
                status: 403,
            );
        }

        $v = $request->validated();
        $flat = [
            'account_sid' => (string) $v['account_sid'],
            'auth_token' => (string) $v['auth_token'],
            'from_number' => (string) $v['from_number'],
        ];
        try {
            $this->verifier->verify(MessagingDriver::Twilio, $flat);
        } catch (SmsProviderException $e) {
            return $this->failure(
                code: 'twilio_verification_failed',
                message: 'Could not connect to Twilio. Check the Account SID and Auth Token (or API key) and try again.',
                status: 422,
                details: ['exception' => $e->getMessage()],
            );
        } catch (Throwable $e) {
            return $this->failure(
                code: 'twilio_verification_failed',
                message: 'Could not connect to Twilio. Check the Account SID and Auth Token (or API key) and try again.',
                status: 422,
                details: ['exception' => $e->getMessage()],
            );
        }

        return $this->success(data: ['ok' => true]);
    }
}
