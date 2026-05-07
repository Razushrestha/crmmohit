<?php

namespace App\Http\Resources;

use App\Domain\Enums\AppPermission;
use App\Models\User;
use App\Services\Referral\ReferralService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Schema;

/** @mixin User */
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $hasContactProfileColumns = Schema::hasColumn('users', 'contact_email');

        $referralService = app(ReferralService::class);
        if ($referralService->referralSchemaIsReady() && $referralService->ensureReferralCode($this->resource)) {
            $this->resource->refresh();
        }

        $referral = $this->when(
            $referralService->referralSchemaIsReady() && $this->resource->isInternal() && ! $this->is_platform,
            function () use ($referralService) {
                return [
                    'code' => $this->referral_code,
                    'link' => $referralService->publicShareUrl($this->resource),
                    'credit_balance_cents' => (int) $this->referral_credit_balance_cents,
                    'reward_rate_percent' => ReferralService::REWARD_RATE_PERCENT,
                    'reward_window' => 'first_12_months',
                    'summary' => $referralService->programSummary(),
                ];
            },
        );

        return [
            'id' => $this->uuid,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'contact_email' => $hasContactProfileColumns ? $this->contact_email : null,
            'notify_copy_to_contact' => $hasContactProfileColumns
                ? (bool) $this->notify_copy_to_contact
                : true,
            'user_type' => $this->user_type?->value,
            'is_platform' => (bool) $this->is_platform,
            'platform_super_admin' => $this->isPlatformSuperAdmin(),
            'roles' => $this->getRoleNames()->values(),
            'permissions' => $this->isPlatformSuperAdmin()
                ? collect(AppPermission::values())->values()
                : $this->getAllPermissions()->pluck('name')->values(),
            'organization' => $this->whenLoaded('organization', function () {
                $org = $this->organization;
                if ($org === null) {
                    return null;
                }

                $raw = is_array($org->settings) ? $org->settings : [];
                $ui = is_array($raw['ui'] ?? null) ? $raw['ui'] : [];
                $resolvedUi = array_replace([
                    'sidebar_variant' => 'inset',
                    'sidebar_style' => 'plain',
                    'density' => 'comfortable',
                    'start_screen' => 'dashboard',
                ], $ui);

                return [
                    'id' => $org->uuid,
                    'name' => $org->name,
                    'slug' => $org->slug,
                    'timezone' => $org->timezone,
                    'business_type' => $org->business_type,
                    'business_category_uuid' => $org->business_category_uuid,
                    'ui' => $resolvedUi,
                ];
            }),
            'email_verified_at' => $this->email_verified_at?->toAtomString(),
            'phone_verified_at' => $this->phone_verified_at?->toAtomString(),
            'last_login_at' => $this->last_login_at?->toAtomString(),
            'referral' => $referral,
        ];
    }
}
