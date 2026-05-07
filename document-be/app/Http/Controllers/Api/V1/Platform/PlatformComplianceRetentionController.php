<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Models\ComplianceRetentionJob;
use App\Models\ComplianceRetentionPolicy;
use App\Models\DocumentRequest;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

final class PlatformComplianceRetentionController
{
    use ApiResponse;

    public function policiesIndex(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformAuditView->value),
            403,
        );

        $policies = ComplianceRetentionPolicy::query()
            ->with(['organization:id,uuid,name'])
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn (ComplianceRetentionPolicy $p): array => $this->serializePolicy($p))
            ->values()
            ->all();

        return $this->success(data: ['items' => $policies]);
    }

    public function policiesStore(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'organization_uuid' => ['nullable', 'uuid'],
            'region' => ['nullable', 'string', 'max:80'],
            'business_type_key' => ['nullable', 'string', 'max:120'],
            'doc_category' => ['nullable', 'string', 'max:120'],
            'action' => ['required', 'string', Rule::in(ComplianceRetentionPolicy::ACTIONS)],
            'retention_days' => ['required', 'integer', 'min:1', 'max:36500'],
            'legal_hold' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $orgId = null;
        if (! empty($validated['organization_uuid'])) {
            $orgId = Organization::query()->where('uuid', $validated['organization_uuid'])->value('id');
            abort_if($orgId === null, 422, 'Unknown organization.');
        }

        $policy = ComplianceRetentionPolicy::query()->create([
            'organization_id' => $orgId,
            'name' => $validated['name'],
            'region' => $validated['region'] ?? null,
            'business_type_key' => $validated['business_type_key'] ?? null,
            'doc_category' => $validated['doc_category'] ?? null,
            'action' => $validated['action'],
            'retention_days' => $validated['retention_days'],
            'legal_hold' => $validated['legal_hold'] ?? false,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return $this->success(data: $this->serializePolicy($policy->fresh(['organization'])));
    }

    public function policiesUpdate(Request $request, string $uuid): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $policy = ComplianceRetentionPolicy::query()->where('uuid', $uuid)->firstOrFail();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'region' => ['sometimes', 'nullable', 'string', 'max:80'],
            'business_type_key' => ['sometimes', 'nullable', 'string', 'max:120'],
            'doc_category' => ['sometimes', 'nullable', 'string', 'max:120'],
            'action' => ['sometimes', 'string', Rule::in(ComplianceRetentionPolicy::ACTIONS)],
            'retention_days' => ['sometimes', 'integer', 'min:1', 'max:36500'],
            'legal_hold' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $policy->fill($validated);
        $policy->save();

        return $this->success(data: $this->serializePolicy($policy->fresh(['organization'])));
    }

    public function policiesDestroy(Request $request, string $uuid): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $policy = ComplianceRetentionPolicy::query()->where('uuid', $uuid)->firstOrFail();
        $policy->delete();

        return $this->success(data: ['deleted' => true]);
    }

    public function simulate(Request $request, string $uuid): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $policy = ComplianceRetentionPolicy::query()->where('uuid', $uuid)->firstOrFail();

        if ($policy->legal_hold) {
            return $this->success(data: [
                'matched_completed_requests' => 0,
                'note' => 'Policy is under legal hold — automated expiry estimates are suppressed.',
            ]);
        }

        if ($policy->organization_id === null) {
            return $this->success(data: [
                'matched_completed_requests' => 0,
                'note' => 'Attach a tenant organization to preview scoped retention impact.',
            ]);
        }

        $cutoff = now()->subDays($policy->retention_days);

        $count = DocumentRequest::query()
            ->where('organization_id', $policy->organization_id)
            ->whereNotNull('completed_at')
            ->where('completed_at', '<=', $cutoff)
            ->count();

        return $this->success(data: [
            'matched_completed_requests' => $count,
            'retention_days' => $policy->retention_days,
            'cutoff_at' => $cutoff->toIso8601String(),
        ]);
    }

    public function jobsIndex(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformAuditView->value),
            403,
        );

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));

        $q = ComplianceRetentionJob::query()->with(['policy']);

        $paginator = $q->orderByDesc('id')->paginate($perPage)->withQueryString();

        return $this->success(data: [
            'items' => array_map(fn (ComplianceRetentionJob $job): array => [
                'id' => (string) $job->uuid,
                'status' => $job->status,
                'dry_run' => $job->dry_run,
                'scheduled_at' => optional($job->scheduled_at)->toIso8601String(),
                'executed_at' => optional($job->executed_at)->toIso8601String(),
                'records_matched' => $job->records_matched,
                'records_processed' => $job->records_processed,
                'summary' => $job->summary,
                'created_at' => optional($job->created_at)->toIso8601String(),
                'policy' => $job->policy ? [
                    'id' => (string) $job->policy->uuid,
                    'name' => $job->policy->name,
                    'action' => $job->policy->action,
                ] : null,
            ], $paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    public function enqueueJob(Request $request, string $uuid): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $validated = $request->validate([
            'dry_run' => ['sometimes', 'boolean'],
        ]);

        $policy = ComplianceRetentionPolicy::query()->where('uuid', $uuid)->firstOrFail();

        $dry = $validated['dry_run'] ?? true;

        $matched = 0;
        if ($policy->organization_id !== null && ! $policy->legal_hold) {
            $cutoff = now()->subDays($policy->retention_days);
            $matched = DocumentRequest::query()
                ->where('organization_id', $policy->organization_id)
                ->whereNotNull('completed_at')
                ->where('completed_at', '<=', $cutoff)
                ->count();
        }

        $job = ComplianceRetentionJob::query()->create([
            'compliance_retention_policy_id' => $policy->id,
            'status' => ComplianceRetentionJob::STATUS_COMPLETED,
            'scheduled_at' => now(),
            'executed_at' => now(),
            'records_matched' => $matched,
            'records_processed' => $dry ? 0 : 0,
            'dry_run' => $dry,
            'summary' => $dry
                ? 'Dry run recorded — no tenant data was modified.'
                : 'Execution logged — connect worker automation to apply deletes/archives.',
        ]);

        return $this->success(data: [
            'job_id' => (string) $job->uuid,
            'records_matched' => $matched,
            'dry_run' => $dry,
        ]);
    }

    private function serializePolicy(ComplianceRetentionPolicy $p): array
    {
        return [
            'id' => (string) $p->uuid,
            'name' => $p->name,
            'region' => $p->region,
            'business_type_key' => $p->business_type_key,
            'doc_category' => $p->doc_category,
            'action' => $p->action,
            'retention_days' => $p->retention_days,
            'legal_hold' => $p->legal_hold,
            'is_active' => $p->is_active,
            'metadata' => $p->metadata,
            'created_at' => optional($p->created_at)->toIso8601String(),
            'updated_at' => optional($p->updated_at)->toIso8601String(),
            'organization' => $p->organization ? [
                'id' => (string) $p->organization->uuid,
                'name' => (string) $p->organization->name,
            ] : null,
        ];
    }
}
