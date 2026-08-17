<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Auth\AcceptTenantAdminInvitationAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Auth\AcceptTenantAdminInvitationRequest;
use App\Http\Resources\UserResource;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;

final class AcceptTenantAdminInvitationController
{
    use ApiResponse;

    public function __invoke(
        AcceptTenantAdminInvitationRequest $request,
        AcceptTenantAdminInvitationAction $action,
    ): JsonResponse {
        try {
            ['user' => $user, 'token' => $token] = $action->execute(
                $request->token(),
                $request->password(),
            );
        } catch (AuthenticationException $e) {
            return $this->failure(
                'invalid_invitation',
                $e->getMessage(),
                422,
            );
        }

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
