<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;

trait ApiResponse
{
    /**
     * @param  mixed  $data  Use plain arrays/values, or a {@see JsonResource}.
     *                       JSON resources are resolved here so nested
     *                       `response()->json(['data' => $resource])` does not
     *                       emit `data: null` in some clients (Laravel
     *                       encodes Resources differently when they are not
     *                       the top-level response).
     */
    protected function success(mixed $data, ?array $meta = null, int $status = 200): JsonResponse
    {
        if ($data instanceof JsonResource) {
            $data = $data->resolve();
        }

        return response()->json([
            'data' => $data,
            'meta' => $meta,
            'error' => null,
        ], $status);
    }

    protected function failure(string $code, string $message, int $status, ?array $details = null): JsonResponse
    {
        return response()->json([
            'data' => null,
            'meta' => null,
            'error' => [
                'code' => $code,
                'message' => $message,
                'details' => $details,
            ],
        ], $status);
    }
}
