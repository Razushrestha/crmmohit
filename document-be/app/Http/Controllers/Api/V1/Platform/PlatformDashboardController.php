<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Models\PlatformIndustry;
use App\Services\Platform\PlatformDashboardAnalyticsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class PlatformDashboardController
{
    use ApiResponse;

    public function __construct(
        private readonly PlatformDashboardAnalyticsService $dashboardAnalytics,
    ) {}

    public function overview(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $now = now();
        [$rangeKey, $rangeDays] = $this->resolveRange($request->query('range'));
        $filter = PlatformIndustry::analyticsFilterFromRequest($request);
        if ($filter['registry_empty']) {
            return $this->success(data: $this->dashboardAnalytics->buildOverview($rangeKey, $rangeDays, $now, []));
        }

        if ($filter['verticals'] === []) {
            return $this->success(
                data: $this->dashboardAnalytics->emptyOverviewNoVerticalSelection($rangeKey, $rangeDays, $now),
            );
        }

        return $this->success(
            data: $this->dashboardAnalytics->buildOverview($rangeKey, $rangeDays, $now, $filter['verticals']),
        );
    }

    /**
     * @return array{0: string, 1: int}
     */
    private function resolveRange(mixed $rawRange): array
    {
        $range = is_string($rawRange) ? trim(strtolower($rawRange)) : '';
        $map = [
            '7d' => 7,
            '30d' => 30,
            '90d' => 90,
            '365d' => 365,
        ];
        if ($range !== '' && array_key_exists($range, $map)) {
            return [$range, $map[$range]];
        }

        return ['30d', 30];
    }
}

