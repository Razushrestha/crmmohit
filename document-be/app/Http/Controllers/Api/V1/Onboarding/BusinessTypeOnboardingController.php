<?php

namespace App\Http\Controllers\Api\V1\Onboarding;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Onboarding\SetBusinessTypeRequest;
use App\Http\Resources\UserResource;
use App\Models\PlatformIndustry;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;

/**
 * One-time industry selection for a new tenant; drives template/category defaults.
 */
final class BusinessTypeOnboardingController
{
    use ApiResponse;

    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    public function index(): JsonResponse
    {
        $items = PlatformIndustry::query()
            ->where('status', PlatformIndustry::STATUS_ACTIVE)
            ->orderBy('position')
            ->orderBy('label')
            ->get(['uuid', 'key', 'label'])
            ->map(fn (PlatformIndustry $industry): array => [
                'id' => (string) $industry->uuid,
                'key' => (string) $industry->key,
                'label' => (string) $industry->label,
            ])
            ->values();

        return $this->success(data: [
            'items' => $items,
        ]);
    }

    public function store(SetBusinessTypeRequest $request): JsonResponse
    {
        $user = $request->user();
        if ($user->is_platform || $user->organization_id === null) {
            return $this->failure(
                code: 'onboarding_unavailable',
                message: 'Business type is not set through this flow for this account.',
                status: 403,
            );
        }

        $organization = $user->organization;
        if ($organization === null) {
            return $this->failure(
                code: 'organization_required',
                message: 'You must belong to an organization.',
                status: 403,
            );
        }

        $uuid = (string) $request->validated('business_category_uuid');
        $industry = PlatformIndustry::query()
            ->where('uuid', $uuid)
            ->where('status', PlatformIndustry::STATUS_ACTIVE)
            ->firstOrFail();
        $value = (string) $industry->key;

        if ($organization->business_type !== null) {
            // Idempotent submit (same value) is treated as success so stale
            // clients can recover without showing a hard error.
            if ($organization->business_type === $value) {
                $user->load(['organization', 'roles']);

                return $this->success(data: new UserResource($user));
            }

            return $this->failure(
                code: 'business_type_already_set',
                message: 'Your organization has already selected a business type.',
                status: 422,
            );
        }

        $organization->business_category_uuid = $uuid;
        $organization->business_type = $value;
        $organization->save();

        $this->auditLogger->log(
            AuditAction::OrganizationBusinessTypeSet,
            $user,
            ActorType::User,
            'organization',
            (string) $organization->uuid,
            beforeState: null,
            afterState: [
                'business_type' => $value,
                'business_category_uuid' => $uuid,
            ],
            metadata: [
                'organization_id' => $organization->id,
            ],
            organizationId: $organization->id,
        );

        $user->load(['organization', 'roles']);

        return $this->success(data: new UserResource($user));
    }
}
