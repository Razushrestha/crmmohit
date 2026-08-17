<?php

namespace App\Actions\Platform;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserType;
use App\Models\Organization;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Str;

final class CreatePlatformOrganizationAction
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(User $actor, array $data): Organization
    {
        $name = (string) $data['name'];
        $slugInput = $data['slug'] ?? null;
        $base = ! empty($slugInput) ? (string) $slugInput : Str::slug($name);
        $slug = $base;
        $n = 1;
        while (Organization::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$n;
            $n++;
        }

        $org = new Organization;
        $org->name = $name;
        $org->slug = (string) $slug;
        $org->timezone = (string) $data['timezone'];
        if (array_key_exists('retention_profile', $data) && $data['retention_profile'] !== null && (string) $data['retention_profile'] !== '') {
            $org->retention_profile = (string) $data['retention_profile'];
        }
        if (array_key_exists('business_type', $data)) {
            $org->business_type = $data['business_type'] === null ? null : (string) $data['business_type'];
        }
        if (array_key_exists('business_category_uuid', $data) && $data['business_category_uuid'] !== null && (string) $data['business_category_uuid'] !== '') {
            $org->business_category_uuid = (string) $data['business_category_uuid'];
        }
        if (array_key_exists('team_member_limit', $data)) {
            $org->team_member_limit = $data['team_member_limit'] === null ? null : (int) $data['team_member_limit'];
        }
        if (array_key_exists('subscription_status', $data) && $data['subscription_status'] !== null && (string) $data['subscription_status'] !== '') {
            $org->subscription_status = (string) $data['subscription_status'];
        }
        if (array_key_exists('subscription_plan', $data)) {
            $org->subscription_plan = $data['subscription_plan'] === null ? null : (string) $data['subscription_plan'];
        }
        if (array_key_exists('plan_monthly_price_cents', $data)) {
            $org->plan_monthly_price_cents = $data['plan_monthly_price_cents'] === null ? null : (int) $data['plan_monthly_price_cents'];
        }
        if (array_key_exists('billing_cycle', $data) && $data['billing_cycle'] !== null && (string) $data['billing_cycle'] !== '') {
            $org->billing_cycle = (string) $data['billing_cycle'];
        }
        if (array_key_exists('trial_ends_at', $data)) {
            $org->trial_ends_at = $data['trial_ends_at'];
        }
        if (array_key_exists('subscribed_at', $data)) {
            $org->subscribed_at = $data['subscribed_at'];
        }
        if (array_key_exists('subscription_canceled_at', $data)) {
            $org->subscription_canceled_at = $data['subscription_canceled_at'];
        }
        if (array_key_exists('health_score', $data)) {
            $org->health_score = $data['health_score'] === null ? null : (int) $data['health_score'];
        }
        if (array_key_exists('billing_email', $data) && $data['billing_email'] !== null) {
            $be = trim((string) $data['billing_email']);
            $org->billing_email = $be !== '' ? $be : null;
        }

        $referralCode = $data['referral_code'] ?? null;
        if (is_string($referralCode) && $referralCode !== '') {
            $referrer = User::query()
                ->where('referral_code', $referralCode)
                ->where('is_platform', false)
                ->where('user_type', UserType::Internal)
                ->first();
            if ($referrer !== null) {
                $org->referred_by_user_id = $referrer->id;
            }
        }

        $org->save();

        $this->auditLogger->log(
            AuditAction::OrganizationCreated,
            $actor,
            ActorType::User,
            'organization',
            (string) $org->uuid,
            null,
            [
                'name' => $org->name,
                'slug' => $org->slug,
                'timezone' => $org->timezone,
                'retention_profile' => $org->retention_profile,
                'business_type' => $org->business_type,
                'business_category_uuid' => $org->business_category_uuid,
                'team_member_limit' => $org->team_member_limit,
                'subscription_status' => $org->subscription_status,
                'subscription_plan' => $org->subscription_plan,
                'plan_monthly_price_cents' => $org->plan_monthly_price_cents,
                'billing_cycle' => $org->billing_cycle,
                'trial_ends_at' => optional($org->trial_ends_at)->toIso8601String(),
                'subscribed_at' => optional($org->subscribed_at)->toIso8601String(),
                'subscription_canceled_at' => optional($org->subscription_canceled_at)->toIso8601String(),
                'health_score' => $org->health_score,
                'referred_by_user_id' => $org->referred_by_user_id,
                'billing_email' => $org->billing_email,
            ],
            null,
            (int) $org->id,
        );

        return $org->fresh() ?? $org;
    }
}
