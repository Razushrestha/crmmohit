<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\Platform\PlatformAuditLogResource;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Services\Audit\AuditSeverityResolver;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

final class PlatformComplianceAccessHistoryController
{
    use ApiResponse;

    /** @var list<string> */
    private const ACCESS_ACTIONS = [
        AuditAction::AuthLoginSucceeded->value,
        AuditAction::AuthLoginFailed->value,
        AuditAction::AuthLogout->value,
        AuditAction::AuthOtpRequested->value,
        AuditAction::AuthOtpVerified->value,
        AuditAction::AuthOtpFailed->value,
        AuditAction::AuthOtpThrottled->value,
        AuditAction::PortalOtpSent->value,
        AuditAction::PortalOtpVerified->value,
        AuditAction::PortalOtpFailed->value,
        AuditAction::PlatformActingAsOrganization->value,
        AuditAction::UserCreated->value,
        AuditAction::UserUpdated->value,
        AuditAction::UserPasswordChanged->value,
        AuditAction::PlatformUserCreated->value,
        AuditAction::PlatformUserUpdated->value,
        AuditAction::PlatformUserDeleted->value,
        AuditAction::OrganizationSuspended->value,
        AuditAction::OrganizationReactivated->value,
        AuditAction::DocumentApproved->value,
        AuditAction::DocumentRejected->value,
        AuditAction::FileUploaded->value,
        AuditAction::FileDeleted->value,
        AuditAction::RecycleBinItemPurged->value,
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
            ->whereIn('action', self::ACCESS_ACTIONS);

        $action = trim((string) $request->query('action', ''));
        if ($action !== '') {
            $q->where('action', Str::limit($action, 100, ''));
        }

        $actor = trim((string) $request->query('actor', ''));
        if ($actor !== '') {
            $needle = '%'.addcslashes(Str::limit($actor, 200, ''), '%_\\').'%';
            $q->whereHas('actor', function ($actorQuery) use ($needle): void {
                $actorQuery->where('name', 'like', $needle)
                    ->orWhere('email', 'like', $needle);
            });
        }

        $orgUuid = trim((string) $request->query('organization', ''));
        if ($orgUuid !== '') {
            if (! Str::isUuid($orgUuid)) {
                $q->whereRaw('0 = 1');
            } else {
                $orgId = Organization::query()->where('uuid', $orgUuid)->value('id');
                if ($orgId) {
                    $q->where('organization_id', $orgId);
                } else {
                    $q->whereRaw('0 = 1');
                }
            }
        }

        $severity = trim((string) $request->query('severity', ''));
        if ($severity !== '' && in_array($severity, ['info', 'warning', 'critical'], true)) {
            if ($severity === 'info') {
                $q->whereNotIn(
                    'action',
                    array_merge(
                        AuditSeverityResolver::actionsFor('warning'),
                        AuditSeverityResolver::actionsFor('critical'),
                    ),
                );
            } else {
                $q->whereIn('action', AuditSeverityResolver::actionsFor($severity));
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
