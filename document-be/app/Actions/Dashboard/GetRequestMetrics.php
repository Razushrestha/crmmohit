<?php

namespace App\Actions\Dashboard;

use App\Actions\Action;
use App\Domain\Requests\States\Archived;
use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\Expired;
use App\Domain\Requests\States\Rejected;
use App\Models\DocumentRequest;
use App\Support\Requests\DocumentRequestProgress;
use App\Support\Tenancy\TenantContext;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Aggregated counts for the internal dashboard. Tenant-scoped via
 * {@see DocumentRequest} global scopes; callers must have resolved access.
 *
 * `total_requests` is the in-pipeline count (excludes completed, rejected,
 * expired, and archived).
 *
 * `avg_seconds_to_complete` / `avg_days_to_complete`: mean duration from
 * `created_at` to `completed_at` for requests in {@see Completed} (full cycle,
 * including staff review).
 *
 * `avg_seconds_to_first_upload`: mean time from invite (`sent_at`, else
 * `created_at`) to the earliest non-deleted {@see DocumentFile} `uploaded_at`
 * on that request (client submission latency).
 */
class GetRequestMetrics extends Action
{
    public function __construct(
        private readonly TenantContext $tenantContext,
    ) {}

    /**
     * @return array{
     *   total_requests: int,
     *   completed_this_month: int,
     *   awaiting_review: int,
     *   at_risk: int,
     *   by_state: array<string, int>,
     *   average_progress: int,
     *   avg_days_to_complete: float|null,
     *   avg_seconds_to_complete: float|null,
     *   avg_seconds_to_first_upload: float|null,
     *   alerts: list<array{type: string, request_id: string, headline: string, subline: string|null}>,
     *   generated_at: string,
     *   filter: array{range_days: int, from: string, to: string}
     * }
     */
    public function execute(int $rangeDays = 30): array
    {
        $orgId = $this->tenantContext->organizationId();
        if ($orgId === null) {
            return $this->emptyPayload($rangeDays);
        }

        $base = fn (): Builder => DocumentRequest::query()->where('organization_id', $orgId);
        $terminal = $this->terminalStateNames();
        $now = Carbon::now();
        $windowStart = $now->copy()->subDays(max(1, $rangeDays))->startOfDay();
        $aggregates = $this->countAggregatesInOneQuery($orgId, $now, $windowStart, $terminal);
        $totalRequests = $aggregates['total_requests'];
        $completedThisMonth = $aggregates['completed_this_month'];
        $awaitingReview = $aggregates['awaiting_review'];
        $atRisk = $aggregates['at_risk'];

        $byState = $base()
            ->where('created_at', '>=', $windowStart)
            ->toBase()
            ->selectRaw('state, count(*) as c')
            ->groupBy('state')
            ->pluck('c', 'state')
            ->all();

        $averageProgress = $this->averageRequiredProgress($base, $windowStart, $terminal);

        $completion = $this->completionDurationMetrics($base, $windowStart, $now);
        $avgSecondsToFirstUpload = $this->averageInviteToFirstUploadSeconds($base, $windowStart, $now);

        $alerts = $this->buildAlerts($base, $windowStart);

        return [
            'total_requests' => $totalRequests,
            'completed_this_month' => $completedThisMonth,
            'awaiting_review' => $awaitingReview,
            'at_risk' => $atRisk,
            'by_state' => $byState,
            'average_progress' => $averageProgress,
            'avg_days_to_complete' => $completion['avg_days'],
            'avg_seconds_to_complete' => $completion['avg_seconds'],
            'avg_seconds_to_first_upload' => $avgSecondsToFirstUpload,
            'alerts' => $alerts,
            'generated_at' => $now->toIso8601String(),
            'filter' => [
                'range_days' => max(1, $rangeDays),
                'from' => $windowStart->toIso8601String(),
                'to' => $now->toIso8601String(),
            ],
        ];
    }

    private function emptyPayload(int $rangeDays = 30): array
    {
        $now = Carbon::now();
        $windowStart = $now->copy()->subDays(max(1, $rangeDays))->startOfDay();
        return [
            'total_requests' => 0,
            'completed_this_month' => 0,
            'awaiting_review' => 0,
            'at_risk' => 0,
            'by_state' => [],
            'average_progress' => 0,
            'avg_days_to_complete' => null,
            'avg_seconds_to_complete' => null,
            'avg_seconds_to_first_upload' => null,
            'alerts' => [],
            'generated_at' => $now->toIso8601String(),
            'filter' => [
                'range_days' => max(1, $rangeDays),
                'from' => $windowStart->toIso8601String(),
                'to' => $now->toIso8601String(),
            ],
        ];
    }

    /**
     * @return list<string>
     */
    private function terminalStateNames(): array
    {
        return [
            Completed::$name,
            Rejected::$name,
            Expired::$name,
            Archived::$name,
        ];
    }

    /**
     * @param  list<string>  $terminal
     * @return array{total_requests: int, completed_this_month: int, awaiting_review: int, at_risk: int}
     */
    private function countAggregatesInOneQuery(int $orgId, Carbon $now, Carbon $windowStart, array $terminal): array
    {
        $connection = DB::connection();
        $driver = $connection->getDriverName();

        if (in_array($driver, ['mysql', 'mariadb', 'pgsql', 'sqlite'], true)) {
            $tp = implode(',', array_fill(0, count($terminal), '?'));
            $row = $connection
                ->table('requests')
                ->where('organization_id', $orgId)
                ->whereNull('deleted_at')
                ->where('created_at', '>=', $windowStart)
                ->selectRaw(
                    "SUM(CASE WHEN state NOT IN ({$tp}) THEN 1 ELSE 0 END) as total_requests, ".
                    'SUM(CASE WHEN state = ? AND completed_at IS NOT NULL '.
                    'AND completed_at >= ? AND completed_at <= ? THEN 1 ELSE 0 END) as completed_this_month, '.
                    'SUM(CASE WHEN state = ? THEN 1 ELSE 0 END) as awaiting_review, '.
                    "SUM(CASE WHEN due_at IS NOT NULL AND due_at < ? AND state NOT IN ({$tp}) THEN 1 ELSE 0 END) as at_risk",
                    array_merge(
                        $terminal,
                        [Completed::$name, $windowStart, $now, AwaitingReview::$name, $now],
                        $terminal,
                    ),
                )
                ->first();

            if ($row === null) {
                return [
                    'total_requests' => 0,
                    'completed_this_month' => 0,
                    'awaiting_review' => 0,
                    'at_risk' => 0,
                ];
            }

            return [
                'total_requests' => (int) ($row->total_requests ?? 0),
                'completed_this_month' => (int) ($row->completed_this_month ?? 0),
                'awaiting_review' => (int) ($row->awaiting_review ?? 0),
                'at_risk' => (int) ($row->at_risk ?? 0),
            ];
        }

        $base = fn (): Builder => DocumentRequest::query()->where('organization_id', $orgId);

        return [
            'total_requests' => (int) $base()->where('created_at', '>=', $windowStart)->whereNotIn('state', $terminal)->count(),
            'completed_this_month' => (int) $base()
                ->where('created_at', '>=', $windowStart)
                ->where('state', Completed::$name)
                ->whereNotNull('completed_at')
                ->whereBetween('completed_at', [$windowStart, $now])
                ->count(),
            'awaiting_review' => (int) $base()->where('created_at', '>=', $windowStart)->where('state', AwaitingReview::$name)->count(),
            'at_risk' => (int) $base()
                ->where('created_at', '>=', $windowStart)
                ->whereNotNull('due_at')
                ->where('due_at', '<', $now)
                ->whereNotIn('state', $terminal)
                ->count(),
        ];
    }

    /**
     * @param  Closure(): Builder<DocumentRequest>  $base
     * @param  list<string>  $terminal
     */
    private function averageRequiredProgress(Closure $base, Carbon $windowStart, array $terminal): int
    {
        /** @var Collection<int, DocumentRequest> $sample */
        $documentSelect = [
            'id', 'uuid', 'request_id', 'status', 'is_required', 'position',
        ];
        $sample = $base()
            ->where('created_at', '>=', $windowStart)
            ->whereNotIn('state', $terminal)
            ->with(['documents' => static fn ($q) => $q->select($documentSelect)])
            ->orderByDesc('updated_at')
            ->limit(80)
            ->get();
        if ($sample->isEmpty()) {
            return 0;
        }
        $values = $sample->map(function (DocumentRequest $r) {
            $p = DocumentRequestProgress::forModel($r);

            return $p['required_total'] > 0
                ? $p['required_percent']
                : $p['percent'];
        });

        return (int) round($values->avg() ?? 0);
    }

    /**
     * Mean seconds and calendar days from creation to completion for finished requests.
     *
     * @return array{avg_seconds: float|null, avg_days: float|null}
     *
     * @param  Closure(): Builder<DocumentRequest>  $base
     */
    private function completionDurationMetrics(Closure $base, Carbon $windowStart, Carbon $now): array
    {
        $filtered = $base()
            ->where('created_at', '>=', $windowStart)
            ->where('state', Completed::$name)
            ->whereNotNull('completed_at')
            ->where('completed_at', '<=', $now)
            ->whereNotNull('created_at');
        if (! $filtered->exists()) {
            return ['avg_seconds' => null, 'avg_days' => null];
        }
        $connection = $filtered->getModel()->getConnection();
        $driver = $connection->getDriverName();
        $avgSeconds = match ($driver) {
            'mysql', 'mariadb' => $base()
                ->where('created_at', '>=', $windowStart)
                ->where('state', Completed::$name)
                ->whereNotNull('completed_at')
                ->where('completed_at', '<=', $now)
                ->whereNotNull('created_at')
                ->toBase()
                ->selectRaw('AVG(TIMESTAMPDIFF(SECOND, created_at, completed_at)) as avg_sec')
                ->value('avg_sec'),
            'pgsql' => $base()
                ->where('created_at', '>=', $windowStart)
                ->where('state', Completed::$name)
                ->whereNotNull('completed_at')
                ->where('completed_at', '<=', $now)
                ->whereNotNull('created_at')
                ->toBase()
                ->selectRaw('AVG(ABS(EXTRACT(EPOCH FROM (completed_at - created_at)))) as avg_sec')
                ->value('avg_sec'),
            'sqlite' => $base()
                ->where('created_at', '>=', $windowStart)
                ->where('state', Completed::$name)
                ->whereNotNull('completed_at')
                ->where('completed_at', '<=', $now)
                ->whereNotNull('created_at')
                ->toBase()
                ->selectRaw("AVG(ABS((strftime('%s', completed_at) - strftime('%s', created_at)))) as avg_sec")
                ->value('avg_sec'),
            default => $filtered->get(['created_at', 'completed_at'])
                ->map(fn (DocumentRequest $r) => (float) abs(
                    $r->created_at->diffInSeconds($r->completed_at)
                ))
                ->avg(),
        };
        if (! is_numeric($avgSeconds) || (float) $avgSeconds < 0) {
            return ['avg_seconds' => null, 'avg_days' => null];
        }

        $sec = round((float) $avgSeconds, 0);

        return [
            'avg_seconds' => $sec,
            'avg_days' => round($sec / 86_400, 4),
        ];
    }

    /**
     * Mean seconds from invite to first uploaded file (any document on the request).
     *
     * @param  Closure(): Builder<DocumentRequest>  $base
     */
    private function averageInviteToFirstUploadSeconds(Closure $base, Carbon $windowStart, Carbon $now): ?float
    {
        $requests = $base()
            ->where('created_at', '>=', $windowStart)
            ->where('created_at', '<=', $now)
            ->with([
                'documents' => static fn ($q) => $q->select('id', 'request_id'),
                'documents.files' => static fn ($q) => $q->select('id', 'document_id', 'uploaded_at'),
            ])
            ->get();

        $durations = [];
        foreach ($requests as $request) {
            $anchor = $request->sent_at ?? $request->created_at;
            if ($anchor === null) {
                continue;
            }
            $firstUpload = null;
            foreach ($request->documents as $document) {
                foreach ($document->files as $file) {
                    if ($file->uploaded_at === null) {
                        continue;
                    }
                    if ($firstUpload === null || $file->uploaded_at->lt($firstUpload)) {
                        $firstUpload = $file->uploaded_at;
                    }
                }
            }
            if ($firstUpload === null || $firstUpload->lt($anchor)) {
                continue;
            }
            $durations[] = (float) abs($anchor->diffInSeconds($firstUpload));
        }

        if ($durations === []) {
            return null;
        }

        return round(array_sum($durations) / count($durations), 0);
    }

    /**
     * @param  Closure(): Builder<DocumentRequest>  $base
     */
    private function buildAlerts(Closure $base, Carbon $windowStart): array
    {
        $overdues = $base()
            ->where('created_at', '>=', $windowStart)
            ->whereNotNull('due_at')
            ->where('due_at', '<', Carbon::now())
            ->whereNotIn('state', $this->terminalStateNames())
            ->orderBy('due_at')
            ->limit(5)
            ->get()
            ->map(fn (DocumentRequest $r) => [
                'type' => 'at_risk',
                'request_id' => (string) $r->uuid,
                'headline' => $r->primary_applicant_name.' — overdue',
                'subline' => $r->due_at !== null
                    ? 'Due '.$r->due_at->timezone(config('app.timezone'))->format('M j, Y')
                    : null,
            ]);

        $review = $base()
            ->where('created_at', '>=', $windowStart)
            ->where('state', AwaitingReview::$name)
            ->orderByDesc('updated_at')
            ->limit(3)
            ->get()
            ->map(fn (DocumentRequest $r) => [
                'type' => 'awaiting_review',
                'request_id' => (string) $r->uuid,
                'headline' => $r->primary_applicant_name.' — ready for review',
                'subline' => $r->loan_scenario,
            ]);

        return $overdues->concat($review)->take(6)->values()->all();
    }
}
