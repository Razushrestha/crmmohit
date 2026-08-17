<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\Platform\PlatformAuditLogResource;
use App\Models\AuditLog;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

final class PlatformComplianceOtpLogController
{
    use ApiResponse;

    /** @var list<string> */
    private const OTP_ACTIONS = [
        AuditAction::AuthOtpRequested->value,
        AuditAction::AuthOtpVerified->value,
        AuditAction::AuthOtpFailed->value,
        AuditAction::AuthOtpThrottled->value,
        AuditAction::PortalOtpSent->value,
        AuditAction::PortalOtpVerified->value,
        AuditAction::PortalOtpFailed->value,
    ];

    public function index(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformAuditView->value),
            403,
        );

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));

        $q = AuditLog::query()
            ->with(['organization', 'actor'])
            ->whereIn('action', self::OTP_ACTIONS);

        $result = trim((string) $request->query('result', ''));
        if ($result === 'failed') {
            $q->whereIn('action', [
                AuditAction::AuthOtpFailed->value,
                AuditAction::PortalOtpFailed->value,
                AuditAction::AuthOtpThrottled->value,
            ]);
        } elseif ($result === 'success') {
            $q->whereIn('action', [
                AuditAction::AuthOtpVerified->value,
                AuditAction::PortalOtpVerified->value,
            ]);
        }

        $orgUuid = trim((string) $request->query('organization', ''));
        if ($orgUuid !== '' && Str::isUuid($orgUuid)) {
            $orgId = Organization::query()->where('uuid', $orgUuid)->value('id');
            if ($orgId) {
                $q->where('organization_id', $orgId);
            } else {
                $q->whereRaw('0 = 1');
            }
        }

        $dateFrom = trim((string) $request->query('date_from', ''));
        if ($dateFrom !== '') {
            try {
                $q->where('created_at', '>=', Carbon::parse($dateFrom)->startOfDay());
            } catch (\Throwable) {
            }
        }

        $dateTo = trim((string) $request->query('date_to', ''));
        if ($dateTo !== '') {
            try {
                $q->where('created_at', '<=', Carbon::parse($dateTo)->endOfDay());
            } catch (\Throwable) {
            }
        }

        $paginator = $q->orderByDesc('id')->paginate($perPage)->withQueryString();

        return $this->success(data: [
            'items' => PlatformAuditLogResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }
}
