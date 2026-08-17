<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Auth\RequestOtpAction;
use App\Actions\Auth\VerifyOtpAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Auth\RequestOtpRequest;
use App\Http\Requests\Auth\VerifyOtpRequest;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;

final class OtpController
{
    use ApiResponse;

    public function request(RequestOtpRequest $request, RequestOtpAction $action): JsonResponse
    {
        $result = $action->execute($request->identifier(), $request->channel());

        if (! $result->ok) {
            $status = $result->reason === 'throttled' ? 429 : 400;

            return $this->failure(
                code: $result->reason ?? 'otp_request_failed',
                message: $result->reason === 'throttled'
                    ? 'Too many OTP requests. Try again later.'
                    : 'Unable to send OTP at this time.',
                status: $status,
                details: $result->reason === 'throttled'
                    ? ['retry_after_seconds' => $result->retryAfterSeconds]
                    : null,
            );
        }

        return $this->success(
            data: [
                'sent' => true,
                'expires_in_seconds' => $result->expiresInSeconds,
            ],
        );
    }

    public function verify(VerifyOtpRequest $request, VerifyOtpAction $action): JsonResponse
    {
        ['user' => $user, 'token' => $token] = $action->execute(
            identifier: $request->identifier(),
            code: $request->code(),
            channel: $request->channel(),
        );

        $user->load(['organization', 'roles']);

        return $this->success(
            data: [
                'token' => $token,
                'token_type' => 'Bearer',
                'user' => new UserResource($user),
            ],
        );
    }
}
