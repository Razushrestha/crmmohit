<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Dashboard\GetRequestMetrics;
use App\Http\Controllers\Api\ApiResponse;
use App\Models\DocumentRequest;
use Illuminate\Http\JsonResponse;

/**
 * Read-only internal dashboard aggregations. Tenant and policy scoped.
 */
class RequestMetricsController
{
    use ApiResponse;

    public function __construct(
        private readonly GetRequestMetrics $metrics,
    ) {}

    public function __invoke(): JsonResponse
    {
        $user = auth()->user() ?? abort(401);
        $user->can('viewAny', DocumentRequest::class) ?: abort(403);

        $rangeDays = $this->resolveRangeDays(request()->query('range'));
        $data = $this->metrics->execute($rangeDays);

        return $this->success(data: $data);
    }

    private function resolveRangeDays(mixed $range): int
    {
        if (! is_string($range)) {
            return 30;
        }
        return match (strtolower(trim($range))) {
            '7d' => 7,
            '90d' => 90,
            '365d' => 365,
            default => 30,
        };
    }
}
