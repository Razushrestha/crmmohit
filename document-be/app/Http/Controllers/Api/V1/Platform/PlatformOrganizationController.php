<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Actions\Platform\ProvisionPlatformTenantWithPrimaryAdminAction;
use App\Actions\Platform\DeletePlatformOrganizationAction;
use App\Actions\Platform\UpdatePlatformOrganizationAction;
use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Platform\StorePlatformOrganizationRequest;
use App\Http\Requests\Platform\UpdatePlatformOrganizationRequest;
use App\Http\Resources\Platform\PlatformOrganizationResource;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * System-operator APIs: cross-tenant access to {@see Organization}.
 */
final class PlatformOrganizationController
{
    use ApiResponse;

    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    public function index(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));

        $query = Organization::query();

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $term = \Illuminate\Support\Str::limit($search, 200, '');
            $query->where(function ($q) use ($term): void {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where('name', 'like', $like)
                    ->orWhere('slug', 'like', $like);
            });
        }
        $status = trim((string) $request->query('subscription_status', ''));
        if ($status !== '') {
            $query->where('subscription_status', $status);
        }
        $businessType = trim((string) $request->query('business_type', ''));
        if ($businessType !== '') {
            $query->where('business_type', $businessType);
        }
        $healthMinRaw = $request->query('health_min');
        if (is_numeric($healthMinRaw)) {
            $query->where('health_score', '>=', (int) $healthMinRaw);
        }

        $paginator = $query
            ->orderBy('name')
            ->paginate($perPage)
            ->withQueryString();

        $resource = [
            'items' => PlatformOrganizationResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ];

        return $this->success(data: $resource);
    }

    public function show(Request $request, Organization $organization): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        return $this->success(data: new PlatformOrganizationResource($organization));
    }

    public function users(Request $request, Organization $organization): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $users = User::query()
            ->withoutGlobalScope('organization')
            ->where('organization_id', $organization->id)
            ->where('is_platform', false)
            ->with('roles:name')
            ->orderBy('name')
            ->limit(200)
            ->get()
            ->map(static fn (User $user): array => [
                'id' => (string) $user->uuid,
                'name' => (string) $user->name,
                'email' => (string) $user->email,
                'phone' => $user->phone,
                'roles' => $user->getRoleNames()->values()->all(),
                'last_login_at' => optional($user->last_login_at)->toIso8601String(),
                'last_login_ip' => $user->last_login_ip,
            ])
            ->values()
            ->all();

        return $this->success(data: [
            'items' => $users,
            'meta' => [
                'total' => count($users),
            ],
        ]);
    }

    public function documents(Request $request, Organization $organization): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );

        $totalRequests = DocumentRequest::query()
            ->withoutGlobalScope('organization')
            ->where('organization_id', $organization->id)
            ->count();
        $activeRequests = DocumentRequest::query()
            ->withoutGlobalScope('organization')
            ->where('organization_id', $organization->id)
            ->whereNull('completed_at')
            ->count();
        $overdueRequests = DocumentRequest::query()
            ->withoutGlobalScope('organization')
            ->where('organization_id', $organization->id)
            ->whereNotNull('due_at')
            ->where('due_at', '<', now())
            ->whereNull('completed_at')
            ->count();
        $totalDocuments = Document::query()
            ->whereHas('request', fn ($q) => $q->withoutGlobalScope('organization')->where('organization_id', $organization->id))
            ->count();
        $approvedDocuments = Document::query()
            ->where('status', Document::STATUS_APPROVED)
            ->whereHas('request', fn ($q) => $q->withoutGlobalScope('organization')->where('organization_id', $organization->id))
            ->count();

        return $this->success(data: [
            'kpis' => [
                'total_requests' => $totalRequests,
                'active_requests' => $activeRequests,
                'overdue_requests' => $overdueRequests,
                'total_documents' => $totalDocuments,
                'approved_documents' => $approvedDocuments,
            ],
            'recent_requests' => DocumentRequest::query()
                ->withoutGlobalScope('organization')
                ->where('organization_id', $organization->id)
                ->select(['uuid', 'template_name', 'primary_applicant_name', 'state', 'updated_at'])
                ->orderByDesc('updated_at')
                ->limit(12)
                ->get()
                ->map(static fn (DocumentRequest $request): array => [
                    'id' => (string) $request->uuid,
                    'template_name' => $request->template_name,
                    'primary_applicant_name' => $request->primary_applicant_name,
                    'state' => (string) $request->state,
                    'updated_at' => optional($request->updated_at)->toIso8601String(),
                ])
                ->values()
                ->all(),
        ]);
    }

    public function store(
        StorePlatformOrganizationRequest $request,
        ProvisionPlatformTenantWithPrimaryAdminAction $provision,
    ): JsonResponse {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $result = $provision->execute($request->user(), $request->validated());

        return $this->success(
            new PlatformOrganizationResource($result['organization']),
            [
                'primary_admin' => [
                    'id' => (string) $result['primary_admin']->uuid,
                    'email' => (string) $result['primary_admin']->email,
                    'account_status' => $result['primary_admin']->account_status?->value,
                    'invite_sent' => $result['invite_sent'],
                    'welcome_email_sent' => $result['welcome_email_sent'],
                ],
            ],
            201,
        );
    }

    public function update(
        UpdatePlatformOrganizationRequest $request,
        Organization $organization,
        UpdatePlatformOrganizationAction $action,
    ): JsonResponse {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $organization = $action->execute($request->user(), $organization, $request->validated());

        return $this->success(new PlatformOrganizationResource($organization));
    }

    public function destroy(Request $request, Organization $organization, DeletePlatformOrganizationAction $action): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        try {
            $action->execute($request->user(), $organization);
        } catch (RuntimeException $e) {
            if ($e->getMessage() === 'organization_has_users') {
                return $this->failure(
                    'conflict',
                    'This organization has users. Remove or reassign them before deleting the tenant.',
                    409,
                );
            }
            throw $e;
        }

        return $this->success(['deleted' => true]);
    }

    public function suspend(Request $request, Organization $organization): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );
        if ($organization->subscription_status === 'suspended' && $organization->suspended_at !== null) {
            return $this->success(data: new PlatformOrganizationResource($organization));
        }
        $before = $organization->only(['subscription_status', 'suspended_at']);
        $organization->forceFill([
            'subscription_status' => 'suspended',
            'suspended_at' => now(),
        ])->save();
        $organization->refresh();

        $this->auditLogger->log(
            AuditAction::OrganizationSuspended,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: 'organization',
            entityId: (string) $organization->uuid,
            beforeState: $before,
            afterState: $organization->only(['subscription_status', 'suspended_at']),
            metadata: null,
            organizationId: (int) $organization->id,
        );

        return $this->success(data: new PlatformOrganizationResource($organization));
    }

    public function reactivate(Request $request, Organization $organization): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );
        if ($organization->subscription_status !== 'suspended' && $organization->suspended_at === null) {
            return $this->success(data: new PlatformOrganizationResource($organization));
        }
        $before = $organization->only(['subscription_status', 'suspended_at']);
        $organization->forceFill([
            'subscription_status' => $organization->subscription_canceled_at === null ? 'active' : 'canceled',
            'suspended_at' => null,
        ])->save();
        $organization->refresh();

        $this->auditLogger->log(
            AuditAction::OrganizationReactivated,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: 'organization',
            entityId: (string) $organization->uuid,
            beforeState: $before,
            afterState: $organization->only(['subscription_status', 'suspended_at']),
            metadata: null,
            organizationId: (int) $organization->id,
        );

        return $this->success(data: new PlatformOrganizationResource($organization));
    }
}
