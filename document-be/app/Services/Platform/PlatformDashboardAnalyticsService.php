<?php

namespace App\Services\Platform;

use App\Domain\Enums\AuditAction;
use App\Models\AuditLog;
use App\Models\ComplianceAlert;
use App\Models\DocumentFile;
use App\Models\DocumentMetadataExtraction;
use App\Models\Organization;
use App\Models\SupportTicket;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Cross-tenant analytics for the platform operator dashboard.
 * All KPIs are computed from database state; no placeholders.
 */
final class PlatformDashboardAnalyticsService
{
    private const OCR_BACKLOG_WARNING = 200;

    private const OCR_BACKLOG_CRITICAL = 500;

    /** Failed login spike vs trailing hourly baseline */
    private const LOGIN_SPIKE_FACTOR = 3;

    /** Minimum failures to evaluate OCR failure-rate anomaly */
    private const OCR_RATE_MIN_SAMPLES = 10;

    /** Fraction threshold for OCR failure spike */
    private const OCR_RATE_SPIKE_THRESHOLD = 0.2;

    /**
     * Non-empty list of {@see Organization::business_type} keys from the platform industry registry
     * (Documents &amp; Categories). Empty registry or selection is handled before queries run.
     *
     * @var list<string>
     */
    private array $scopedVerticalKeys = [];

    /**
     * @return array<string, mixed>
     */
    public function buildOverview(string $rangeKey, int $rangeDays, CarbonInterface $now, array $verticalKeys): array
    {
        if ($verticalKeys === []) {
            return $this->buildEmptyOverview($rangeKey, $rangeDays, $now, [
                'vertical_registry_empty' => true,
                'vertical_selection_empty' => false,
            ]);
        }

        $this->scopedVerticalKeys = array_values(array_unique($verticalKeys));

        try {
            return $this->buildOverviewScoped($rangeKey, $rangeDays, $now);
        } finally {
            $this->scopedVerticalKeys = [];
        }
    }

    /**
     * Registry has industries but the requested vertical query resolved to none (e.g. unknown keys).
     *
     * @return array<string, mixed>
     */
    public function emptyOverviewNoVerticalSelection(string $rangeKey, int $rangeDays, CarbonInterface $now): array
    {
        return $this->buildEmptyOverview($rangeKey, $rangeDays, $now, [
            'vertical_registry_empty' => false,
            'vertical_selection_empty' => true,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function buildOverviewScoped(string $rangeKey, int $rangeDays, CarbonInterface $now): array
    {
        $windowStart = $now->copy()->subDays($rangeDays)->startOfDay();
        $todayStart = $now->copy()->startOfDay();
        $monthStart = $now->copy()->startOfMonth();

        $thirtyDaysAgo = $now->copy()->subDays(30)->startOfDay();

        $mrrCents = $this->currentMrrCents($now);
        $arrCents = $mrrCents * 12;
        $mrrAtWindowStart = $this->mrrSnapshotAt($windowStart);
        $revenueGrowthPercent = $this->periodGrowthPercent($mrrAtWindowStart, $mrrCents);

        $activeTenants = Organization::query()
            ->whereIn('business_type', $this->scopedVerticalKeys)
            ->where(static function (Builder $q) use ($now): void {
                $q->whereIn('subscription_status', ['active', 'past_due'])
                    ->orWhere(static function (Builder $nested) use ($now): void {
                        $nested->where('subscription_status', 'trialing')
                            ->where(static function (Builder $t) use ($now): void {
                                $t->whereNull('trial_ends_at')->orWhere('trial_ends_at', '>=', $now);
                            });
                    });
            })
            ->count();

        $trialTenants = Organization::query()
            ->whereIn('business_type', $this->scopedVerticalKeys)
            ->where('subscription_status', 'trialing')
            ->where(static function (Builder $q) use ($now): void {
                $q->whereNull('trial_ends_at')->orWhere('trial_ends_at', '>=', $now);
            })
            ->count();

        $churnedLast30Days = Organization::query()
            ->whereIn('business_type', $this->scopedVerticalKeys)
            ->where('subscription_status', 'canceled')
            ->whereNotNull('subscription_canceled_at')
            ->where('subscription_canceled_at', '>=', $thirtyDaysAgo)
            ->count();

        $documentUploadsInRange = $this->documentFilesForScopedVerticals()
            ->whereNotNull('uploaded_at')
            ->where('uploaded_at', '>=', $windowStart)
            ->where('uploaded_at', '<=', $now)
            ->count();

        $documentUploadsToday = $this->documentFilesForScopedVerticals()
            ->whereNotNull('uploaded_at')
            ->where('uploaded_at', '>=', $todayStart)
            ->where('uploaded_at', '<=', $now)
            ->count();

        $documentUploadsCalendarMonth = $this->documentFilesForScopedVerticals()
            ->whereNotNull('uploaded_at')
            ->where('uploaded_at', '>=', $monthStart)
            ->where('uploaded_at', '<=', $now)
            ->count();

        $ocrCompletedInPeriod = $this->extractionsForScopedVerticals()
            ->where('status', 'completed')
            ->whereNotNull('processed_at')
            ->where('processed_at', '>=', $windowStart)
            ->where('processed_at', '<=', $now)
            ->count();

        $ocrFailedInPeriod = $this->extractionsForScopedVerticals()
            ->where('status', 'failed')
            ->whereNotNull('processed_at')
            ->where('processed_at', '>=', $windowStart)
            ->where('processed_at', '<=', $now)
            ->count();

        $ocrTerminalInPeriod = $ocrCompletedInPeriod + $ocrFailedInPeriod;
        $ocrSuccessRatePercent = $ocrTerminalInPeriod > 0
            ? round(($ocrCompletedInPeriod / $ocrTerminalInPeriod) * 100, 2)
            : null;

        $ocrSuccessToday = $this->extractionsForScopedVerticals()
            ->where('status', 'completed')
            ->whereNotNull('processed_at')
            ->where('processed_at', '>=', $todayStart)
            ->where('processed_at', '<=', $now)
            ->count();

        $ocrFailedToday = $this->extractionsForScopedVerticals()
            ->where('status', 'failed')
            ->whereNotNull('processed_at')
            ->where('processed_at', '>=', $todayStart)
            ->where('processed_at', '<=', $now)
            ->count();

        $ocrQueueBacklog = $this->extractionsForScopedVerticals()
            ->whereIn('status', ['pending', 'processing'])
            ->count();

        $storageUtilizationBytes = (int) $this->documentFilesForScopedVerticals()
            ->sum('size_bytes');

        $verticalKeys = $this->scopedVerticalKeys;
        $supportOpenItems = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->whereHas(
                'organization',
                static fn (Builder $oq) => $oq->whereIn('business_type', $verticalKeys),
            )
            ->whereNotIn('status', [SupportTicket::STATUS_COMPLETED, SupportTicket::STATUS_CANCELLED])
            ->count();

        $industrySegmentation = Organization::query()
            ->whereIn('business_type', $this->scopedVerticalKeys)
            ->where('created_at', '>=', $windowStart)
            ->selectRaw('business_type as segment, COUNT(*) as count')
            ->groupBy('segment')
            ->orderByDesc('count')
            ->get()
            ->map(fn ($row): array => [
                'segment' => (string) $row->segment,
                'count' => (int) $row->count,
            ])
            ->values()
            ->all();

        $trends = $this->buildSixMonthTrends($now);
        $revenueSeries = $this->buildRevenueSeries($windowStart, $now, $rangeDays);
        $documentVolumeSeries = $this->buildDocumentVolumeSeries($windowStart, $now, $rangeDays);
        $cohorts = $this->buildCohortRetention($now);
        $churnRisks = $this->buildChurnRiskQueue($now);
        $activityFeed = $this->buildActivityFeed($now);
        $anomalyAlerts = $this->buildAnomalyAlerts($now, $ocrQueueBacklog, $ocrFailedToday, $ocrSuccessToday);

        return [
            'kpis' => [
                'active_tenants' => $activeTenants,
                'trial_tenants' => $trialTenants,
                'churned_last_30_days' => $churnedLast30Days,
                'mrr_cents' => $mrrCents,
                'arr_cents' => $arrCents,
                'revenue_growth_percent' => $revenueGrowthPercent,
                /** @deprecated Use document_uploads_in_range */
                'daily_document_volume' => $documentUploadsToday,
                /** @deprecated Use document_uploads_calendar_month */
                'monthly_document_volume' => $documentUploadsCalendarMonth,
                'document_uploads_in_range' => $documentUploadsInRange,
                'document_uploads_today' => $documentUploadsToday,
                'document_uploads_calendar_month' => $documentUploadsCalendarMonth,
                'ocr_success_rate_percent' => $ocrSuccessRatePercent,
                'ocr_completed_in_period' => $ocrCompletedInPeriod,
                'ocr_failed_in_period' => $ocrFailedInPeriod,
                'ocr_success_today' => $ocrSuccessToday,
                'ocr_failed_today' => $ocrFailedToday,
                'ocr_queue_backlog' => $ocrQueueBacklog,
                'storage_utilization_bytes' => $storageUtilizationBytes,
                'support_open_items' => $supportOpenItems,
            ],
            'industry_segmentation' => $industrySegmentation,
            'trends' => $trends,
            'revenue_series' => $revenueSeries,
            'document_volume_series' => $documentVolumeSeries,
            'cohorts' => $cohorts,
            'churn_risks' => $churnRisks,
            'activity_feed' => $activityFeed,
            'anomaly_alerts' => $anomalyAlerts,
            'filter' => [
                'range' => $rangeKey,
                'range_days' => $rangeDays,
                'from' => $windowStart->toIso8601String(),
                'to' => $now->toIso8601String(),
                'vertical_keys' => $this->scopedVerticalKeys,
                'vertical_registry_empty' => false,
                'vertical_selection_empty' => false,
            ],
        ];
    }

    /**
     * When no industries exist in Documents &amp; Categories, or no vertical is selected for analytics.
     *
     * @param  array<string, mixed>  $filterExtras
     * @return array<string, mixed>
     */
    private function buildEmptyOverview(string $rangeKey, int $rangeDays, CarbonInterface $now, array $filterExtras = []): array
    {
        $windowStart = $now->copy()->subDays($rangeDays)->startOfDay();
        $cohorts = Collection::make(range(5, 0, -1))
            ->map(function (int $i) use ($now): array {
                $cohortStart = $now->copy()->startOfMonth()->subMonths($i);

                return [
                    'cohort_month' => $cohortStart->format('Y-m'),
                    'cohort_size' => 0,
                    'retention' => [],
                ];
            })
            ->values()
            ->all();

        return [
            'kpis' => [
                'active_tenants' => 0,
                'trial_tenants' => 0,
                'churned_last_30_days' => 0,
                'mrr_cents' => 0,
                'arr_cents' => 0,
                'revenue_growth_percent' => 0.0,
                'daily_document_volume' => 0,
                'monthly_document_volume' => 0,
                'document_uploads_in_range' => 0,
                'document_uploads_today' => 0,
                'document_uploads_calendar_month' => 0,
                'ocr_success_rate_percent' => null,
                'ocr_completed_in_period' => 0,
                'ocr_failed_in_period' => 0,
                'ocr_success_today' => 0,
                'ocr_failed_today' => 0,
                'ocr_queue_backlog' => 0,
                'storage_utilization_bytes' => 0,
                'support_open_items' => 0,
            ],
            'industry_segmentation' => [],
            'trends' => [],
            'revenue_series' => [],
            'document_volume_series' => [],
            'cohorts' => $cohorts,
            'churn_risks' => [],
            'activity_feed' => [],
            'anomaly_alerts' => [],
            'filter' => array_merge([
                'range' => $rangeKey,
                'range_days' => $rangeDays,
                'from' => $windowStart->toIso8601String(),
                'to' => $now->toIso8601String(),
                'vertical_keys' => [],
                'vertical_registry_empty' => true,
                'vertical_selection_empty' => false,
            ], $filterExtras),
        ];
    }

    private function documentFilesForScopedVerticals(): Builder
    {
        return DocumentFile::query()
            ->whereNull('deleted_at')
            ->whereHas(
                'document.request.organization',
                fn (Builder $oq) => $oq->whereIn('business_type', $this->scopedVerticalKeys),
            );
    }

    private function extractionsForScopedVerticals(): Builder
    {
        $orgIds = Organization::query()
            ->whereIn('business_type', $this->scopedVerticalKeys)
            ->select('id');

        return DocumentMetadataExtraction::query()->whereIn('organization_id', $orgIds);
    }

    private function currentMrrCents(CarbonInterface $now): int
    {
        return $this->mrrSnapshotAt($now);
    }

    private function mrrSnapshotAt(CarbonInterface $moment): int
    {
        return (int) Organization::query()
            ->whereIn('business_type', $this->scopedVerticalKeys)
            ->where(static function (Builder $q) use ($moment): void {
                $q->whereNull('subscribed_at')
                    ->orWhere('subscribed_at', '<=', $moment);
            })
            ->where(static function (Builder $q) use ($moment): void {
                $q->whereNull('subscription_canceled_at')
                    ->orWhere('subscription_canceled_at', '>', $moment);
            })
            ->where(static function (Builder $q) use ($moment): void {
                $q->where('subscription_status', '!=', 'trialing')
                    ->orWhereNull('trial_ends_at')
                    ->orWhere('trial_ends_at', '>=', $moment);
            })
            ->whereNotIn('subscription_status', ['canceled', 'suspended'])
            ->sum('plan_monthly_price_cents');
    }

    private function periodGrowthPercent(int $baselineCents, int $currentCents): float
    {
        if ($baselineCents <= 0) {
            return $currentCents > 0 ? 100.0 : 0.0;
        }

        return round((($currentCents - $baselineCents) / $baselineCents) * 100, 2);
    }

    /**
     * @return list<array{month:string,new_tenants:int,document_uploads:int,mrr_snapshot_cents:int}>
     */
    private function buildSixMonthTrends(CarbonInterface $now): array
    {
        $months = Collection::make(range(5, 1, -1))
            ->map(fn (int $i): CarbonInterface => $now->copy()->startOfMonth()->subMonths($i))
            ->push($now->copy()->startOfMonth());

        return $months->map(function (CarbonInterface $monthStart) use ($now): array {
            $monthEnd = $monthStart->copy()->endOfMonth();
            if ($monthEnd->greaterThan($now)) {
                $monthEnd = $now->copy();
            }

            $newTenants = Organization::query()
                ->whereIn('business_type', $this->scopedVerticalKeys)
                ->whereBetween('created_at', [$monthStart, $monthEnd])
                ->count();

            $documentUploads = $this->documentFilesForScopedVerticals()
                ->whereNotNull('uploaded_at')
                ->whereBetween('uploaded_at', [$monthStart, $monthEnd])
                ->count();

            $mrrSnapshot = $this->mrrSnapshotAt($monthEnd);

            return [
                'month' => $monthStart->format('Y-m'),
                'new_tenants' => $newTenants,
                'document_uploads' => $documentUploads,
                'documents_processed' => $documentUploads,
                'mrr_snapshot_cents' => $mrrSnapshot,
            ];
        })->values()->all();
    }

    /**
     * Bucket MRR snapshots along the selected dashboard window (UTC buckets).
     *
     * @return list<array{period_start:string,mrr_cents:int,arr_cents:int}>
     */
    private function buildRevenueSeries(
        CarbonInterface $windowStart,
        CarbonInterface $now,
        int $rangeDays,
    ): array {
        $bucketDays = $rangeDays <= 31 ? 1 : ($rangeDays <= 120 ? 7 : 30);
        $out = [];
        $cursor = $windowStart->copy();
        while ($cursor->lessThanOrEqualTo($now)) {
            $bucketEnd = $cursor->copy()->addDays($bucketDays)->subSecond();
            if ($bucketEnd->greaterThan($now)) {
                $bucketEnd = $now->copy();
            }
            $mrr = $this->mrrSnapshotAt($bucketEnd);
            $out[] = [
                'period_start' => $cursor->toIso8601String(),
                'mrr_cents' => $mrr,
                'arr_cents' => $mrr * 12,
            ];
            $cursor = $cursor->copy()->addDays($bucketDays)->startOfDay();
        }

        return $out;
    }

    /**
     * @return list<array{period_start:string,upload_count:int}>
     */
    private function buildDocumentVolumeSeries(
        CarbonInterface $windowStart,
        CarbonInterface $now,
        int $rangeDays,
    ): array {
        $bucketDays = $rangeDays <= 31 ? 1 : ($rangeDays <= 120 ? 7 : 30);
        $out = [];
        $cursor = $windowStart->copy();
        while ($cursor->lessThanOrEqualTo($now)) {
            $bucketEnd = $cursor->copy()->addDays($bucketDays)->subSecond();
            if ($bucketEnd->greaterThan($now)) {
                $bucketEnd = $now->copy();
            }
            $count = $this->documentFilesForScopedVerticals()
                ->whereNotNull('uploaded_at')
                ->whereBetween('uploaded_at', [$cursor, $bucketEnd])
                ->count();
            $out[] = [
                'period_start' => $cursor->toIso8601String(),
                'upload_count' => $count,
            ];
            $cursor = $cursor->copy()->addDays($bucketDays)->startOfDay();
        }

        return $out;
    }

    /**
     * Signup-month cohorts with retention checkpoints (non-static).
     *
     * @return list<array{cohort_month:string,cohort_size:int,retention: list<array{month_offset:int,rate_percent:float|null>}>}
     */
    private function buildCohortRetention(CarbonInterface $now): array
    {
        $cohortMonths = Collection::make(range(5, 0, -1))
            ->map(fn (int $i): CarbonInterface => $now->copy()->startOfMonth()->subMonths($i));

        $result = [];

        foreach ($cohortMonths as $cohortStart) {
            $cohortEnd = $cohortStart->copy()->endOfMonth();
            $memberIds = Organization::query()
                ->whereIn('business_type', $this->scopedVerticalKeys)
                ->whereBetween('created_at', [$cohortStart, $cohortEnd])
                ->pluck('id');
            $size = $memberIds->count();
            $retention = [];
            if ($size === 0) {
                $result[] = [
                    'cohort_month' => $cohortStart->format('Y-m'),
                    'cohort_size' => 0,
                    'retention' => [],
                ];

                continue;
            }

            $maxOffset = 6;
            for ($offset = 0; $offset <= $maxOffset; $offset++) {
                $checkpoint = $cohortStart->copy()->addMonths($offset)->endOfMonth();
                if ($checkpoint->greaterThan($now)) {
                    break;
                }
                $retained = Organization::query()
                    ->whereIn('id', $memberIds)
                    ->where(static function (Builder $q) use ($checkpoint): void {
                        $q->whereNull('subscription_canceled_at')
                            ->orWhere('subscription_canceled_at', '>', $checkpoint);
                    })
                    ->count();
                $retention[] = [
                    'month_offset' => $offset,
                    'rate_percent' => round(($retained / $size) * 100, 2),
                ];
            }

            $result[] = [
                'cohort_month' => $cohortStart->format('Y-m'),
                'cohort_size' => $size,
                'retention' => $retention,
            ];
        }

        return $result;
    }

    /**
     * @return list<array{organization_uuid:string,organization_name:string,score:int,factors:list<array{code:string,label:string,weight:int}>}>
     */
    private function buildChurnRiskQueue(CarbonInterface $now): array
    {
        $orgs = Organization::query()
            ->whereIn('business_type', $this->scopedVerticalKeys)
            ->select(['id', 'uuid', 'name', 'subscription_status', 'trial_ends_at', 'health_score', 'subscription_canceled_at'])
            ->whereNotIn('subscription_status', ['canceled'])
            ->orderBy('health_score')
            ->limit(100)
            ->get();

        $scored = $orgs->map(function (Organization $org) use ($now): ?array {
            $score = 0;
            $factors = [];

            if ($org->subscription_status === 'past_due') {
                $score += 40;
                $factors[] = ['code' => 'past_due', 'label' => 'Subscription past due', 'weight' => 40];
            }

            if ($org->subscription_status === 'trialing' && $org->trial_ends_at !== null && $org->trial_ends_at->lessThan($now)) {
                $score += 35;
                $factors[] = ['code' => 'expired_trial', 'label' => 'Trial end date passed', 'weight' => 35];
            }

            if ($org->subscription_status === 'suspended') {
                $score += 45;
                $factors[] = ['code' => 'suspended', 'label' => 'Tenant suspended', 'weight' => 45];
            }

            $health = $org->health_score;
            if ($health !== null && $health < 40) {
                $score += 20;
                $factors[] = ['code' => 'low_health', 'label' => 'Health score under 40', 'weight' => 20];
            } elseif ($health !== null && $health < 55) {
                $score += 10;
                $factors[] = ['code' => 'moderate_health', 'label' => 'Health score under 55', 'weight' => 10];
            }

            if ($score <= 0) {
                return null;
            }

            return [
                'organization_uuid' => (string) $org->uuid,
                'organization_name' => (string) $org->name,
                'score' => $score,
                'factors' => $factors,
            ];
        })->filter()->sortByDesc('score')->take(25)->values()->all();

        return $scored;
    }

    /**
     * @return list<array{id:string,type:string,title:string,occurred_at:string,metadata:array<string,mixed>}>
     */
    private function buildActivityFeed(CarbonInterface $now): array
    {
        $events = collect();

        $signupActions = [
            AuditAction::OrganizationCreated->value,
            AuditAction::UserCreated->value,
        ];

        AuditLog::query()
            ->with(['organization:id,uuid,name'])
            ->whereNotNull('organization_id')
            ->whereHas(
                'organization',
                fn (Builder $oq) => $oq->whereIn('business_type', $this->scopedVerticalKeys),
            )
            ->whereIn('action', $signupActions)
            ->where('created_at', '>=', $now->copy()->subDays(14))
            ->orderByDesc('created_at')
            ->limit(30)
            ->get()
            ->each(function (AuditLog $log) use ($events): void {
                $orgName = $log->organization?->name ?? 'Organization';
                $title = $log->action === AuditAction::OrganizationCreated->value
                    ? "{$orgName} workspace created"
                    : 'Team member invited';
                $events->push([
                    'id' => 'audit:'.$log->uuid,
                    'type' => $log->action === AuditAction::OrganizationCreated->value ? 'signup' : 'signup',
                    'title' => $title,
                    'occurred_at' => $log->created_at?->toIso8601String() ?? '',
                    'metadata' => ['source' => 'audit_log', 'action' => $log->action],
                ]);
            });

        AuditLog::query()
            ->with(['organization:id,uuid,name'])
            ->whereNotNull('organization_id')
            ->whereHas(
                'organization',
                fn (Builder $oq) => $oq->whereIn('business_type', $this->scopedVerticalKeys),
            )
            ->where('action', AuditAction::OrganizationUpdated->value)
            ->where('created_at', '>=', $now->copy()->subDays(14))
            ->orderByDesc('created_at')
            ->limit(80)
            ->get()
            ->each(function (AuditLog $log) use ($events): void {
                $before = is_array($log->before_state) ? $log->before_state : [];
                $after = is_array($log->after_state) ? $log->after_state : [];
                $planBefore = data_get($before, 'subscription_plan');
                $planAfter = data_get($after, 'subscription_plan');
                $priceBefore = data_get($before, 'plan_monthly_price_cents');
                $priceAfter = data_get($after, 'plan_monthly_price_cents');
                $subBefore = data_get($before, 'subscription_status');
                $subAfter = data_get($after, 'subscription_status');

                $billingChanged = ($planBefore !== $planAfter && $planAfter !== null)
                    || ($priceBefore !== $priceAfter && $priceAfter !== null)
                    || ($subBefore !== $subAfter && in_array($subAfter, ['active', 'past_due', 'trialing'], true));

                if (! $billingChanged) {
                    return;
                }

                $orgName = $log->organization?->name ?? 'Organization';
                $events->push([
                    'id' => 'audit-billing:'.$log->uuid,
                    'type' => 'payment',
                    'title' => "{$orgName} subscription updated",
                    'occurred_at' => $log->created_at?->toIso8601String() ?? '',
                    'metadata' => [
                        'source' => 'audit_log',
                        'before_subscription_status' => $subBefore,
                        'after_subscription_status' => $subAfter,
                    ],
                ]);
            });

        $this->extractionsForScopedVerticals()
            ->where('status', 'failed')
            ->whereNotNull('processed_at')
            ->where('processed_at', '>=', $now->copy()->subDays(14))
            ->orderByDesc('processed_at')
            ->limit(25)
            ->get()
            ->each(function (DocumentMetadataExtraction $row) use ($events): void {
                $events->push([
                    'id' => 'ocr:'.$row->uuid,
                    'type' => 'ocr_failure',
                    'title' => 'OCR extraction failed',
                    'occurred_at' => $row->processed_at?->toIso8601String() ?? '',
                    'metadata' => [
                        'document_type' => $row->document_type,
                        'error_message' => $row->error_message,
                    ],
                ]);
            });

        ComplianceAlert::query()
            ->with(['organization:id,uuid,name'])
            ->whereHas(
                'organization',
                fn (Builder $oq) => $oq->whereIn('business_type', $this->scopedVerticalKeys),
            )
            ->where('created_at', '>=', $now->copy()->subDays(14))
            ->whereIn('severity', [ComplianceAlert::SEVERITY_HIGH, ComplianceAlert::SEVERITY_CRITICAL])
            ->orderByDesc('created_at')
            ->limit(25)
            ->get()
            ->each(function (ComplianceAlert $alert) use ($events): void {
                $org = $alert->organization?->name ?? 'Platform';
                $events->push([
                    'id' => 'compliance:'.$alert->uuid,
                    'type' => 'compliance_alert',
                    'title' => "{$org}: {$alert->title}",
                    'occurred_at' => $alert->created_at?->toIso8601String() ?? '',
                    'metadata' => [
                        'severity' => $alert->severity,
                        'status' => $alert->status,
                        'rule_code' => $alert->rule_code,
                    ],
                ]);
            });

        return $events
            ->filter(fn (array $e): bool => $e['occurred_at'] !== '')
            ->sortByDesc('occurred_at')
            ->take(30)
            ->values()
            ->all();
    }

    /**
     * @return list<array{severity:string,code:string,title:string,message:string,trigger:string,detected_at:string,metadata:array<string,mixed>}>
     */
    private function buildAnomalyAlerts(
        CarbonInterface $now,
        int $ocrQueueBacklog,
        int $ocrFailedToday,
        int $ocrSuccessToday,
    ): array {
        $alerts = [];

        if ($ocrQueueBacklog >= self::OCR_BACKLOG_CRITICAL) {
            $alerts[] = [
                'severity' => 'critical',
                'code' => 'ocr_backlog_critical',
                'title' => 'OCR backlog critically high',
                'message' => "Pending/processing OCR jobs: {$ocrQueueBacklog} (threshold ".self::OCR_BACKLOG_CRITICAL.')',
                'trigger' => 'ocr_queue_backlog >= '.self::OCR_BACKLOG_CRITICAL,
                'detected_at' => $now->toIso8601String(),
                'metadata' => ['backlog' => $ocrQueueBacklog],
            ];
        } elseif ($ocrQueueBacklog >= self::OCR_BACKLOG_WARNING) {
            $alerts[] = [
                'severity' => 'warning',
                'code' => 'ocr_backlog_warning',
                'title' => 'OCR backlog elevated',
                'message' => "Pending/processing OCR jobs: {$ocrQueueBacklog} (threshold ".self::OCR_BACKLOG_WARNING.')',
                'trigger' => 'ocr_queue_backlog >= '.self::OCR_BACKLOG_WARNING,
                'detected_at' => $now->toIso8601String(),
                'metadata' => ['backlog' => $ocrQueueBacklog],
            ];
        }

        $hourStart = $now->copy()->subHour();
        $failLastHour = AuditLog::query()
            ->where('action', AuditAction::AuthLoginFailed->value)
            ->where('created_at', '>=', $hourStart)
            ->count();
        $failPrevSixHours = AuditLog::query()
            ->where('action', AuditAction::AuthLoginFailed->value)
            ->where('created_at', '>=', $now->copy()->subHours(7))
            ->where('created_at', '<', $hourStart)
            ->count();
        $baselineHourly = max(1, (int) round($failPrevSixHours / 6));

        if ($failLastHour >= max(10, $baselineHourly * self::LOGIN_SPIKE_FACTOR)) {
            $alerts[] = [
                'severity' => 'warning',
                'code' => 'failed_login_spike',
                'title' => 'Failed login spike',
                'message' => "{$failLastHour} failed logins in the last hour vs ~{$baselineHourly}/hour baseline.",
                'trigger' => 'failed_logins_last_hour >= max(10, baseline × '.self::LOGIN_SPIKE_FACTOR.')',
                'detected_at' => $now->toIso8601String(),
                'metadata' => ['fail_last_hour' => $failLastHour, 'baseline_hourly' => $baselineHourly],
            ];
        }

        $todayProcessed = $ocrSuccessToday + $ocrFailedToday;
        if ($todayProcessed >= self::OCR_RATE_MIN_SAMPLES) {
            $failRate = $ocrFailedToday / $todayProcessed;
            if ($failRate >= self::OCR_RATE_SPIKE_THRESHOLD) {
                $alerts[] = [
                    'severity' => 'warning',
                    'code' => 'ocr_failure_rate_spike',
                    'title' => 'High OCR failure rate today',
                    'message' => sprintf(
                        '%d failures of %d OCR completions today (%.1f%%).',
                        $ocrFailedToday,
                        $todayProcessed,
                        $failRate * 100
                    ),
                    'trigger' => 'ocr_failure_rate_today >= '.(self::OCR_RATE_SPIKE_THRESHOLD * 100).'% with min '.self::OCR_RATE_MIN_SAMPLES.' samples',
                    'detected_at' => $now->toIso8601String(),
                    'metadata' => [
                        'failures' => $ocrFailedToday,
                        'successes' => $ocrSuccessToday,
                        'rate' => round($failRate, 4),
                    ],
                ];
            }
        }

        return $alerts;
    }
}
