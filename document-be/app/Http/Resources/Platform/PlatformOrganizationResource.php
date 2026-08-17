<?php

namespace App\Http\Resources\Platform;

use App\Models\Organization;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Cross-tenant organization summary for system operators.
 *
 * @mixin Organization
 */
class PlatformOrganizationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'name' => $this->name,
            'slug' => $this->slug,
            'timezone' => $this->timezone,
            'retention_profile' => $this->retention_profile,
            'business_type' => $this->business_type,
            'business_category_uuid' => $this->business_category_uuid,
            'team_member_limit' => $this->team_member_limit,
            'subscription_status' => $this->subscription_status,
            'subscription_plan' => $this->subscription_plan,
            'plan_monthly_price_cents' => $this->plan_monthly_price_cents,
            'billing_cycle' => $this->billing_cycle,
            'trial_ends_at' => optional($this->trial_ends_at)->toIso8601String(),
            'subscribed_at' => optional($this->subscribed_at)->toIso8601String(),
            'subscription_canceled_at' => optional($this->subscription_canceled_at)->toIso8601String(),
            'suspended_at' => optional($this->suspended_at)->toIso8601String(),
            'health_score' => $this->health_score,
            'billing_email' => $this->billing_email,
            'created_at' => optional($this->created_at)->toIso8601String(),
        ];
    }
}
