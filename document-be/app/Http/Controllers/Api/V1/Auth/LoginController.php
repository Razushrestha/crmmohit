<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Auth\LoginAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;

final class LoginController
{
    use ApiResponse;

    public function __invoke(LoginRequest $request, LoginAction $action): JsonResponse
    {
        ['user' => $user, 'token' => $token] = $action->execute($request->email(), $request->password());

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
