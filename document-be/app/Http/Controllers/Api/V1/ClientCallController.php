<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Clients\PlaceClientCallRequest;
use App\Services\Portal\TwilioDirectCall;
use Illuminate\Http\JsonResponse;

class ClientCallController
{
    use ApiResponse;

    public function __construct(
        private readonly TwilioDirectCall $calls,
    ) {}

    public function __invoke(PlaceClientCallRequest $request): JsonResponse
    {
        $payload = $request->validated();
        $placed = $this->calls->place(
            to: (string) $payload['phone'],
            clientName: (string) $payload['name'],
        );

        if (! $placed) {
            return $this->failure(
                code: 'call.unavailable',
                message: 'System calling is not configured yet. Please connect Twilio voice settings.',
                status: 422,
            );
        }

        return $this->success(data: [
            'placed' => true,
        ]);
    }
}
