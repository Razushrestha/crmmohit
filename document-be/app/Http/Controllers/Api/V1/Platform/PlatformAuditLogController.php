<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\Platform\PlatformAuditLogResource;
use App\Models\AuditLog;
use App\Services\Audit\AuditLogDescriptionBuilder;
use App\Services\Audit\AuditSeverityResolver;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Global audit stream for platform users with {@see AppPermission::PlatformAuditView}.
 */
final class PlatformAuditLogController
{
    use ApiResponse;

    public function index(Request $request): JsonResponse|StreamedResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformAuditView->value),
            403,
        );

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));

        $q = AuditLog::query()
            ->with(['organization', 'actor']);

        $action = trim((string) $request->query('action', ''));
        if ($action !== '') {
            $q->where('action', \Illuminate\Support\Str::limit($action, 100, ''));
        }

        $actor = trim((string) $request->query('actor', ''));
        if ($actor !== '') {
            $needle = '%'.addcslashes(\Illuminate\Support\Str::limit($actor, 200, ''), '%_\\').'%';
            $q->whereHas('actor', function ($actorQuery) use ($needle): void {
                $actorQuery->where('name', 'like', $needle)
                    ->orWhere('email', 'like', $needle);
            });
        }

        $orgUuid = trim((string) $request->query('organization', ''));
        if ($orgUuid !== '') {
            if (! \Illuminate\Support\Str::isUuid($orgUuid)) {
                $q->whereRaw('0 = 1');
            } else {
                $orgId = \App\Models\Organization::query()
                    ->where('uuid', $orgUuid)
                    ->value('id');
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
                // Ignore malformed date filters rather than failing the whole query.
            }
        }

        $dateTo = trim((string) $request->query('date_to', ''));
        if ($dateTo !== '') {
            try {
                $q->where('created_at', '<=', Carbon::parse($dateTo)->endOfDay());
            } catch (\Throwable) {
                // Ignore malformed date filters rather than failing the whole query.
            }
        }

        if ($request->query('format') === 'csv') {
            return $this->streamCsv($q);
        }

        $paginator = $q
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $resource = [
            'items' => PlatformAuditLogResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ];

        return $this->success(data: $resource);
    }

    private function streamCsv(\Illuminate\Database\Eloquent\Builder $query): StreamedResponse
    {
        $filename = 'platform-audit-'.now()->format('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($query): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }

            fputcsv($out, [
                'timestamp',
                'severity',
                'action',
                'summary',
                'actor_name',
                'actor_email',
                'actor_role',
                'target_type',
                'target_id',
                'organization',
                'ip_address',
                'user_agent',
            ]);

            foreach ($query->orderByDesc('id')->cursor() as $row) {
                fputcsv($out, [
                    optional($row->created_at)->toIso8601String(),
                    AuditSeverityResolver::resolve((string) $row->action),
                    $row->action,
                    AuditLogDescriptionBuilder::render($row),
                    $row->actor?->name,
                    $row->actor?->email,
                    $row->actor_role,
                    $row->entity_type,
                    $row->entity_id,
                    $row->organization?->name,
                    $row->ip_address,
                    $row->user_agent,
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Cache-Control' => 'no-store',
        ]);
    }
}
