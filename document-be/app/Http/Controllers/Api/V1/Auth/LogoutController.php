<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Auth\LogoutAction;
use App\Http\Controllers\Api\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class LogoutController
{
    use ApiResponse;

    public function __invoke(Request $request, LogoutAction $action): JsonResponse
    {
        $user = $request->user();

        if ($user !== null) {
            $action->execute($user);
        }

        return $this->success(data: ['logged_out' => true]);
    }
}
