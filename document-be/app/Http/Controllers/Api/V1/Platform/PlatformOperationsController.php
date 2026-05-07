<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Platform\UpdatePlatformConfigRequest;
use App\Models\AuditLog;
use App\Models\ComplianceAlert;
use App\Models\DocumentFile;
use App\Models\DocumentMetadataExtraction;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\PlatformIndustry;
use App\Models\PlatformSetting;
use App\Services\Audit\AuditLogger;
use App\Services\Compliance\ComplianceAlertAutomationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

final class PlatformOperationsController
{
    use ApiResponse;

    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly ComplianceAlertAutomationService $complianceAlertAutomation,
    ) {}

    public function subscriptionsOverview(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $rows = Organization::query()
            ->selectRaw('COALESCE(subscription_status, ?) as status, COUNT(*) as tenants, COALESCE(SUM(plan_monthly_price_cents), 0) as mrr_cents', ['trialing'])
            ->groupBy('status')
            ->orderByDesc('tenants')
            ->get();

        $plans = Organization::query()
            ->selectRaw('COALESCE(subscription_plan, ?) as plan, COUNT(*) as tenants, COALESCE(SUM(plan_monthly_price_cents), 0) as mrr_cents', ['unassigned'])
            ->groupBy('plan')
            ->orderByDesc('mrr_cents')
            ->limit(10)
            ->get();

        $totalMrr = (int) Organization::query()
            ->whereIn('subscription_status', ['active', 'trialing'])
            ->sum('plan_monthly_price_cents');

        $configuredPlans = $this->billingPlansConfig();
        $planCatalog = $configuredPlans !== []
            ? $configuredPlans
            : $plans->map(fn ($row): array => [
                'id' => (string) $row->plan,
                'name' => ucfirst(str_replace('_', ' ', (string) $row->plan)),
                'description' => 'Generated from current tenant subscription distribution.',
                'monthly_price_cents' => (int) round(((int) $row->mrr_cents) / max(1, (int) $row->tenants)),
                'max_users' => null,
                'max_documents' => null,
                'status' => 'active',
                'features' => [],
            ])->values()->all();

        return $this->success(data: [
            'total_mrr_cents' => $totalMrr,
            'total_arr_cents' => $totalMrr * 12,
            'statuses' => $rows->map(fn ($row): array => [
                'status' => (string) $row->status,
                'tenants' => (int) $row->tenants,
                'mrr_cents' => (int) $row->mrr_cents,
            ])->values()->all(),
            'plans' => $plans->map(fn ($row): array => [
                'plan' => (string) $row->plan,
                'tenants' => (int) $row->tenants,
                'mrr_cents' => (int) $row->mrr_cents,
            ])->values()->all(),
            'plan_catalog' => $planCatalog,
        ]);
    }

    public function billingPlanSubscriptionUsage(Request $request, string $plan): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $planId = trim($plan);
        if ($planId === '') {
            return $this->failure('PLAN_NOT_FOUND', 'Unknown subscription plan.', 404);
        }

        $plans = $this->billingPlansConfig();
        $exists = collect($plans)->contains(static fn (array $row): bool => $row['id'] === $planId);
        if (! $exists) {
            return $this->failure('PLAN_NOT_FOUND', 'Unknown subscription plan.', 404);
        }

        $count = $this->countBlockingSubscriptionsForPlan($planId);

        return $this->success(data: [
            'plan_id' => $planId,
            'blocking_subscription_count' => $count,
            'can_delete' => $count === 0,
        ]);
    }

    public function destroyBillingPlan(Request $request, string $plan): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $planId = trim($plan);
        if ($planId === '') {
            return $this->failure('PLAN_NOT_FOUND', 'Unknown subscription plan.', 404);
        }

        $plans = $this->billingPlansConfig();
        $idx = collect($plans)->search(static fn (array $row): bool => $row['id'] === $planId);
        if ($idx === false) {
            return $this->failure('PLAN_NOT_FOUND', 'Unknown subscription plan.', 404);
        }

        /** @var array<string, mixed> $removed */
        $removed = $plans[$idx];
        $count = $this->countBlockingSubscriptionsForPlan($planId);
        if ($count > 0) {
            return $this->failure(
                'PLAN_IN_USE',
                sprintf(
                    'This plan is currently assigned to %d active subscription(s). Move or cancel those subscriptions before deleting the plan.',
                    $count,
                ),
                409,
                ['active_subscriptions_count' => $count],
            );
        }

        unset($plans[$idx]);
        $next = array_values($plans);
        $this->persistBillingPlans($request, $next);

        $this->auditLogger->log(
            AuditAction::BillingPlanDeleted,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: 'billing_plan',
            entityId: $planId,
            beforeState: $removed,
            afterState: null,
            metadata: [
                'action' => 'PLAN_DELETED',
                'plan_id' => $planId,
                'plan_name' => $removed['name'],
                'actor_user_uuid' => $request->user()?->uuid,
            ],
            organizationId: null,
        );

        return $this->success(data: ['plans' => $next]);
    }

    public function archiveBillingPlan(Request $request, string $plan): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $planId = trim($plan);
        if ($planId === '') {
            return $this->failure('PLAN_NOT_FOUND', 'Unknown subscription plan.', 404);
        }

        $plans = $this->billingPlansConfig();
        $idx = collect($plans)->search(static fn (array $row): bool => $row['id'] === $planId);
        if ($idx === false) {
            return $this->failure('PLAN_NOT_FOUND', 'Unknown subscription plan.', 404);
        }

        /** @var array<string, mixed> $before */
        $before = $plans[$idx];
        $plans[$idx]['status'] = 'archived';
        $this->persistBillingPlans($request, array_values($plans));

        /** @var array<string, mixed> $after */
        $after = $plans[$idx];

        $this->auditLogger->log(
            AuditAction::BillingPlanArchived,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: 'billing_plan',
            entityId: $planId,
            beforeState: $before,
            afterState: $after,
            metadata: [
                'plan_id' => $planId,
                'plan_name' => $before['name'],
                'actor_user_uuid' => $request->user()?->uuid,
            ],
            organizationId: null,
        );

        return $this->success(data: ['plans' => array_values($plans)]);
    }

    private function countBlockingSubscriptionsForPlan(string $planId): int
    {
        $now = now();

        return Organization::query()
            ->where('subscription_plan', $planId)
            ->where(function (Builder $q) use ($now): void {
                $q->whereIn('subscription_status', ['active', 'past_due'])
                    ->orWhere(function (Builder $nested) use ($now): void {
                        $nested->where('subscription_status', 'trialing')
                            ->where(function (Builder $t) use ($now): void {
                                $t->whereNull('trial_ends_at')->orWhere('trial_ends_at', '>=', $now);
                            });
                    });
            })
            ->count();
    }

    /**
     * @param  list<array<string, mixed>>  $plans
     */
    private function persistBillingPlans(Request $request, array $plans): void
    {
        PlatformSetting::query()->updateOrCreate(
            ['key' => 'billing_plans'],
            ['value' => $plans, 'updated_by_id' => $request->user()?->id],
        );
    }

    public function ocrOverview(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $statusCounts = DocumentMetadataExtraction::query()
            ->selectRaw('status, COUNT(*) as count')
            ->groupBy('status')
            ->pluck('count', 'status')
            ->map(fn ($value) => (int) $value);

        $providers = DocumentMetadataExtraction::query()
            ->selectRaw('COALESCE(ocr_provider, ?) as provider, COUNT(*) as total, SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as failed, AVG(overall_confidence) as avg_confidence', ['unknown', 'failed'])
            ->groupBy('provider')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($row): array => [
                'provider' => (string) $row->provider,
                'total' => (int) $row->total,
                'failed' => (int) $row->failed,
                'avg_confidence' => $row->avg_confidence !== null ? round((float) $row->avg_confidence, 2) : null,
            ])
            ->values()
            ->all();

        $oldestPendingAt = DocumentMetadataExtraction::query()
            ->where('status', 'pending')
            ->min('created_at');

        $daily = Collection::make(range(6, 0, -1))
            ->map(function (int $daysAgo): array {
                $date = now()->subDays($daysAgo)->toDateString();
                $completed = DocumentMetadataExtraction::query()
                    ->where('status', 'completed')
                    ->whereDate('processed_at', $date)
                    ->count();
                $failed = DocumentMetadataExtraction::query()
                    ->where('status', 'failed')
                    ->whereDate('processed_at', $date)
                    ->count();

                return [
                    'date' => $date,
                    'completed' => $completed,
                    'failed' => $failed,
                ];
            })
            ->push([
                'date' => now()->toDateString(),
                'completed' => DocumentMetadataExtraction::query()
                    ->where('status', 'completed')
                    ->whereDate('processed_at', now()->toDateString())
                    ->count(),
                'failed' => DocumentMetadataExtraction::query()
                    ->where('status', 'failed')
                    ->whereDate('processed_at', now()->toDateString())
                    ->count(),
            ])
            ->values()
            ->all();

        return $this->success(data: [
            'queue' => [
                'pending' => (int) ($statusCounts['pending'] ?? 0),
                'completed' => (int) ($statusCounts['completed'] ?? 0),
                'failed' => (int) ($statusCounts['failed'] ?? 0),
                'oldest_pending_at' => $oldestPendingAt ? Carbon::parse((string) $oldestPendingAt)->toIso8601String() : null,
            ],
            'providers' => $providers,
            'daily_processing' => $daily,
        ]);
    }

    public function complianceOverview(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformAuditView->value),
            403,
        );

        $last7Days = now()->subDays(7);

        $otpSent = AuditLog::query()->where('action', AuditAction::PortalOtpSent->value)->where('created_at', '>=', $last7Days)->count();
        $otpFailed = AuditLog::query()->where('action', AuditAction::PortalOtpFailed->value)->where('created_at', '>=', $last7Days)->count();
        $consents = AuditLog::query()->where('action', AuditAction::PortalConsentRecorded->value)->where('created_at', '>=', $last7Days)->count();
        $authFailures = AuditLog::query()->where('action', AuditAction::AuthLoginFailed->value)->where('created_at', '>=', now()->subDay())->count();

        $recentSuspicious = AuditLog::query()
            ->with(['organization:id,uuid,name'])
            ->whereIn('action', [
                AuditAction::AuthLoginFailed->value,
                AuditAction::PortalOtpFailed->value,
                AuditAction::AuthOtpThrottled->value,
            ])
            ->orderByDesc('id')
            ->limit(20)
            ->get()
            ->map(fn (AuditLog $log): array => [
                'id' => (string) $log->uuid,
                'action' => (string) $log->action,
                'created_at' => optional($log->created_at)->toIso8601String(),
                'organization' => $log->organization ? [
                    'id' => (string) $log->organization->uuid,
                    'name' => (string) $log->organization->name,
                ] : null,
                'ip_address' => $log->ip_address,
            ])
            ->values()
            ->all();

        $this->complianceAlertAutomation->syncFromAuditSignals(false);

        $openAlertCounts = ComplianceAlert::query()
            ->whereNull('deleted_at')
            ->where('status', '!=', ComplianceAlert::STATUS_RESOLVED)
            ->selectRaw('severity, COUNT(*) as aggregate')
            ->groupBy('severity')
            ->pluck('aggregate', 'severity')
            ->map(fn ($value) => (int) $value)
            ->all();

        $severityTrend = [];
        for ($i = 13; $i >= 0; $i--) {
            $day = now()->subDays($i)->toDateString();
            $row = ['date' => $day];
            foreach (ComplianceAlert::SEVERITIES as $severity) {
                $row[$severity] = ComplianceAlert::query()
                    ->whereDate('created_at', $day)
                    ->where('severity', $severity)
                    ->count();
            }
            $severityTrend[] = $row;
        }

        return $this->success(data: [
            'otp_sent_last_7_days' => $otpSent,
            'otp_failed_last_7_days' => $otpFailed,
            'consent_records_last_7_days' => $consents,
            'auth_failures_last_24h' => $authFailures,
            'recent_suspicious_events' => $recentSuspicious,
            'open_alert_counts_by_severity' => [
                'critical' => (int) ($openAlertCounts['critical'] ?? 0),
                'high' => (int) ($openAlertCounts['high'] ?? 0),
                'medium' => (int) ($openAlertCounts['medium'] ?? 0),
                'low' => (int) ($openAlertCounts['low'] ?? 0),
            ],
            'severity_trend_days_14' => $severityTrend,
        ]);
    }

    public function supportOverview(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $atRiskTenants = Organization::query()
            ->where(function ($q): void {
                $q->whereIn('subscription_status', ['past_due', 'suspended'])
                    ->orWhere(function ($inner): void {
                        $inner->whereNotNull('health_score')->where('health_score', '<=', 50);
                    });
            })
            ->count();

        $overdueRequests = DocumentRequest::query()
            ->whereNotNull('due_at')
            ->where('due_at', '<', now())
            ->whereNull('completed_at')
            ->count();

        $tenantBacklog = DB::table('requests')
            ->join('organizations', 'organizations.id', '=', 'requests.organization_id')
            ->whereNotNull('requests.due_at')
            ->where('requests.due_at', '<', now())
            ->whereNull('requests.completed_at')
            ->groupBy('organizations.uuid', 'organizations.name')
            ->selectRaw('organizations.uuid as id, organizations.name as name, COUNT(*) as overdue')
            ->orderByDesc('overdue')
            ->limit(10)
            ->get()
            ->map(fn ($row): array => [
                'id' => (string) $row->id,
                'name' => (string) $row->name,
                'overdue' => (int) $row->overdue,
            ])
            ->values()
            ->all();

        return $this->success(data: [
            'at_risk_tenants' => $atRiskTenants,
            'overdue_requests' => $overdueRequests,
            'top_backlog_tenants' => $tenantBacklog,
            'support_sla_breaches' => 0,
        ]);
    }

    public function growthOverview(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $filter = PlatformIndustry::analyticsFilterFromRequest($request);

        $emptyPayload = static fn (array $filterMeta): array => [
            'adoption' => [
                'tenants_with_vertical_percent' => 0.0,
                'tenants_with_seat_limits_percent' => 0.0,
            ],
            'vertical_profitability' => [],
            'churn_risk_tenants' => [],
            'filter' => $filterMeta,
        ];

        if ($filter['registry_empty']) {
            return $this->success(data: $emptyPayload([
                'vertical_keys' => [],
                'vertical_registry_empty' => true,
                'vertical_selection_empty' => false,
            ]));
        }

        if ($filter['verticals'] === []) {
            return $this->success(data: $emptyPayload([
                'vertical_keys' => [],
                'vertical_registry_empty' => false,
                'vertical_selection_empty' => true,
            ]));
        }

        $verticals = $filter['verticals'];

        $totalTenants = max(1, Organization::query()->whereIn('business_type', $verticals)->count());
        $withBusinessType = Organization::query()
            ->whereIn('business_type', $verticals)
            ->whereNotNull('business_type')
            ->where('business_type', '!=', 'other')
            ->count();
        $withConfiguredSeats = Organization::query()
            ->whereIn('business_type', $verticals)
            ->whereNotNull('team_member_limit')
            ->count();

        $verticalProfitability = Organization::query()
            ->whereIn('organizations.business_type', $verticals)
            ->leftJoin('requests', 'requests.organization_id', '=', 'organizations.id')
            ->selectRaw('organizations.business_type as vertical, COUNT(DISTINCT organizations.id) as tenants, COALESCE(SUM(organizations.plan_monthly_price_cents), 0) as mrr_cents, COUNT(requests.id) as requests_count')
            ->groupBy('vertical')
            ->orderByDesc('mrr_cents')
            ->get()
            ->map(fn ($row): array => [
                'vertical' => (string) $row->vertical,
                'tenants' => (int) $row->tenants,
                'mrr_cents' => (int) $row->mrr_cents,
                'requests_count' => (int) $row->requests_count,
            ])
            ->values()
            ->all();

        $atRisk = Organization::query()
            ->whereIn('business_type', $verticals)
            ->select(['uuid', 'name', 'subscription_status', 'health_score', 'trial_ends_at'])
            ->where(function ($q): void {
                $q->where('subscription_status', 'past_due')
                    ->orWhere(function ($inner): void {
                        $inner->whereNotNull('health_score')->where('health_score', '<=', 40);
                    });
            })
            ->orderBy('health_score')
            ->limit(12)
            ->get()
            ->map(fn (Organization $org): array => [
                'id' => (string) $org->uuid,
                'name' => (string) $org->name,
                'subscription_status' => (string) $org->subscription_status,
                'health_score' => $org->health_score,
                'trial_ends_at' => optional($org->trial_ends_at)->toIso8601String(),
            ])
            ->values()
            ->all();

        return $this->success(data: [
            'adoption' => [
                'tenants_with_vertical_percent' => round(($withBusinessType / $totalTenants) * 100, 2),
                'tenants_with_seat_limits_percent' => round(($withConfiguredSeats / $totalTenants) * 100, 2),
            ],
            'vertical_profitability' => $verticalProfitability,
            'churn_risk_tenants' => $atRisk,
            'filter' => [
                'vertical_keys' => $verticals,
                'vertical_registry_empty' => false,
                'vertical_selection_empty' => false,
            ],
        ]);
    }

    public function config(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        return $this->success(data: $this->configPayload());
    }

    public function updateConfig(UpdatePlatformConfigRequest $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $validated = $request->validated();
        $before = $this->configPayload();

        foreach ($validated as $key => $value) {
            if ($key === 'stripe_integration' && ! $request->user()?->can(AppPermission::PlatformTenantsManage->value)) {
                abort(403, 'Only platform admins can update Stripe integration settings.');
            }
            PlatformSetting::query()->updateOrCreate(
                ['key' => $key],
                ['value' => $value, 'updated_by_id' => $request->user()?->id],
            );
        }

        $after = $this->configPayload();

        $this->auditLogger->log(
            AuditAction::OrganizationUpdated,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: 'platform_config',
            entityId: 'global',
            beforeState: $before,
            afterState: $after,
            metadata: ['keys' => array_keys($validated)],
            organizationId: null,
        );

        return $this->success(data: $after);
    }

    private function configPayload(): array
    {
        $map = PlatformSetting::query()
            ->whereIn('key', [
                'module_toggles',
                'feature_flags',
                'workflow_defaults',
                'sms_defaults',
                'retention_defaults',
                'stripe_integration',
                'billing_plans',
                'coupon_codes',
            ])
            ->pluck('value', 'key');

        $moduleToggles = $this->normalizeAssocArray($map['module_toggles'] ?? []);
        $featureFlags = $this->normalizeAssocArray($map['feature_flags'] ?? []);
        $workflowDefaults = $this->normalizeAssocArray($map['workflow_defaults'] ?? []);
        $smsDefaults = $this->normalizeAssocArray($map['sms_defaults'] ?? []);
        $retentionDefaults = $this->normalizeAssocArray($map['retention_defaults'] ?? []);
        $stripeIntegration = $this->normalizeStripeIntegration($map['stripe_integration'] ?? []);
        $billingPlans = $this->normalizePlanList($map['billing_plans'] ?? []);
        $couponCodes = $this->normalizeCouponList($map['coupon_codes'] ?? []);

        return [
            'module_toggles' => $moduleToggles,
            'feature_flags' => $featureFlags,
            'workflow_defaults' => $workflowDefaults !== [] ? $workflowDefaults : [
                'default_due_days' => 14,
                'auto_reminder_days' => 3,
                'escalation_days' => 7,
            ],
            'sms_defaults' => $smsDefaults,
            'retention_defaults' => $retentionDefaults !== [] ? $retentionDefaults : [
                'default_profile' => 'standard',
            ],
            'stripe_integration' => $stripeIntegration,
            'billing_plans' => $billingPlans,
            'coupon_codes' => $couponCodes,
        ];
    }

    /**
     * @return list<array{
     *   id: string,
     *   name: string,
     *   description: ?string,
     *   monthly_price_cents: int,
     *   max_users: ?int,
     *   max_documents: ?int,
     *   status: string,
     *   features: list<string>
     * }>
     */
    private function billingPlansConfig(): array
    {
        $value = PlatformSetting::query()->where('key', 'billing_plans')->value('value');
        return $this->normalizePlanList($value);
    }

    /**
     * Platform settings are stored as JSON values and older data can contain
     * list arrays (`[]`) where consumers expect object maps (`{}`).
     *
     * @return array<string, mixed>
     */
    private function normalizeAssocArray(mixed $value): array
    {
        if (! is_array($value) || array_is_list($value)) {
            return [];
        }

        return $value;
    }

    /**
     * @return list<array{
     *   id: string,
     *   name: string,
     *   description: ?string,
     *   monthly_price_cents: int,
     *   max_users: ?int,
     *   max_documents: ?int,
     *   status: string,
     *   features: list<string>
     * }>
     */
    private function normalizePlanList(mixed $value): array
    {
        if (! is_array($value) || ! array_is_list($value)) {
            return [];
        }

        return collect($value)
            ->filter(static fn ($row): bool => is_array($row))
            ->map(static function (array $row): array {
                $features = isset($row['features']) && is_array($row['features'])
                    ? array_values(array_filter($row['features'], static fn ($f): bool => is_string($f) && trim($f) !== ''))
                    : [];

                return [
                    'id' => (string) ($row['id'] ?? ''),
                    'name' => (string) ($row['name'] ?? ''),
                    'description' => isset($row['description']) ? (string) $row['description'] : null,
                    'monthly_price_cents' => max(0, (int) ($row['monthly_price_cents'] ?? 0)),
                    'max_users' => isset($row['max_users']) ? max(1, (int) $row['max_users']) : null,
                    'max_documents' => isset($row['max_documents']) ? max(1, (int) $row['max_documents']) : null,
                    'status' => (string) ($row['status'] ?? 'active'),
                    'features' => $features,
                ];
            })
            ->filter(static fn (array $plan): bool => $plan['id'] !== '' && $plan['name'] !== '')
            ->values()
            ->all();
    }

    /**
     * @return list<array{
     *   id: string,
     *   code: string,
     *   discount_type: string,
     *   discount_value: float,
     *   expires_at: ?string,
     *   usage_limit: ?int,
     *   per_user_limit: ?int,
     *   scope_type: string,
     *   scope_value: ?string,
     *   status: string,
     *   usage_count: int,
     *   created_at: ?string,
     *   updated_at: ?string
     * }>
     */
    private function normalizeCouponList(mixed $value): array
    {
        if (! is_array($value) || ! array_is_list($value)) {
            return [];
        }

        return collect($value)
            ->filter(static fn ($row): bool => is_array($row))
            ->map(static function (array $row): array {
                $discountType = (string) ($row['discount_type'] ?? 'flat');
                $discountValue = (float) ($row['discount_value'] ?? 0);
                if ($discountType === 'percentage') {
                    $discountValue = max(1, min(100, $discountValue));
                } else {
                    $discountType = 'flat';
                    $discountValue = max(0.01, $discountValue);
                }

                $scopeType = (string) ($row['scope_type'] ?? 'all');
                if (! in_array($scopeType, ['all', 'business_type', 'business'], true)) {
                    $scopeType = 'all';
                }

                $status = (string) ($row['status'] ?? 'active');
                if (! in_array($status, ['active', 'inactive'], true)) {
                    $status = 'active';
                }

                return [
                    'id' => (string) ($row['id'] ?? ''),
                    'code' => strtoupper(trim((string) ($row['code'] ?? ''))),
                    'discount_type' => $discountType,
                    'discount_value' => $discountValue,
                    'expires_at' => isset($row['expires_at']) && is_string($row['expires_at']) && trim($row['expires_at']) !== ''
                        ? $row['expires_at']
                        : null,
                    'usage_limit' => isset($row['usage_limit']) ? max(1, (int) $row['usage_limit']) : null,
                    'per_user_limit' => isset($row['per_user_limit']) ? max(1, (int) $row['per_user_limit']) : null,
                    'scope_type' => $scopeType,
                    'scope_value' => isset($row['scope_value']) && is_string($row['scope_value']) && trim($row['scope_value']) !== ''
                        ? trim((string) $row['scope_value'])
                        : null,
                    'status' => $status,
                    'usage_count' => max(0, (int) ($row['usage_count'] ?? 0)),
                    'created_at' => isset($row['created_at']) && is_string($row['created_at']) && trim($row['created_at']) !== ''
                        ? $row['created_at']
                        : null,
                    'updated_at' => isset($row['updated_at']) && is_string($row['updated_at']) && trim($row['updated_at']) !== ''
                        ? $row['updated_at']
                        : null,
                ];
            })
            ->filter(static fn (array $coupon): bool => $coupon['id'] !== '' && $coupon['code'] !== '')
            ->unique(static fn (array $coupon): string => $coupon['code'])
            ->values()
            ->all();
    }

    /**
     * @return array{
     *   publishable_key: ?string,
     *   secret_key: ?string,
     *   webhook_signing_secret: ?string,
     *   default_currency: string,
     *   default_price_id: ?string,
     *   is_active: bool
     * }
     */
    private function normalizeStripeIntegration(mixed $value): array
    {
        $data = $this->normalizeAssocArray($value);

        $currency = strtoupper(trim((string) ($data['default_currency'] ?? 'AUD')));
        if (strlen($currency) !== 3) {
            $currency = 'AUD';
        }

        return [
            'publishable_key' => isset($data['publishable_key']) ? trim((string) $data['publishable_key']) : null,
            'secret_key' => isset($data['secret_key']) ? trim((string) $data['secret_key']) : null,
            'webhook_signing_secret' => isset($data['webhook_signing_secret']) ? trim((string) $data['webhook_signing_secret']) : null,
            'default_currency' => $currency,
            'default_price_id' => isset($data['default_price_id']) ? trim((string) $data['default_price_id']) : null,
            'is_active' => isset($data['is_active']) ? (bool) $data['is_active'] : false,
        ];
    }
}

