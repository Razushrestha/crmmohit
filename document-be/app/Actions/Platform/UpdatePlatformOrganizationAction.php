<?php

namespace App\Actions\Platform;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\Organization;
use App\Models\PlatformIndustry;
use App\Models\User;
use App\Services\Audit\AuditLogger;

final class UpdatePlatformOrganizationAction
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(User $actor, Organization $organization, array $data): Organization
    {
        $before = $organization->only([
            'name',
            'slug',
            'timezone',
            'retention_profile',
            'business_type',
            'business_category_uuid',
            'team_member_limit',
            'subscription_status',
            'subscription_plan',
            'plan_monthly_price_cents',
            'billing_cycle',
            'trial_ends_at',
            'subscribed_at',
            'subscription_canceled_at',
            'suspended_at',
            'health_score',
        ]);

        if (array_key_exists('name', $data)) {
            $organization->name = (string) $data['name'];
        }
        if (array_key_exists('slug', $data) && $data['slug'] !== null && (string) $data['slug'] !== '') {
            $organization->slug = (string) $data['slug'];
        }
        if (array_key_exists('timezone', $data)) {
            $organization->timezone = (string) $data['timezone'];
        }
        if (array_key_exists('retention_profile', $data)) {
            $organization->retention_profile = (string) $data['retention_profile'];
        }
        if (array_key_exists('business_category_uuid', $data)
            && $data['business_category_uuid'] !== null
            && (string) $data['business_category_uuid'] !== '') {
            $organization->business_category_uuid = (string) $data['business_category_uuid'];
            $key = PlatformIndustry::query()->where('uuid', $data['business_category_uuid'])->value('key');
            if ($key !== null) {
                $organization->business_type = $key;
            }
        } elseif (array_key_exists('business_type', $data)) {
            $organization->business_type = $data['business_type'] === null ? null : (string) $data['business_type'];
            if ($organization->business_type !== null) {
                $organization->business_category_uuid = PlatformIndustry::query()
                    ->where('key', $organization->business_type)
                    ->value('uuid');
            } else {
                $organization->business_category_uuid = null;
            }
        }
        if (array_key_exists('team_member_limit', $data)) {
            $organization->team_member_limit = $data['team_member_limit'] === null ? null : (int) $data['team_member_limit'];
        }
        if (array_key_exists('subscription_status', $data)) {
            $organization->subscription_status = $data['subscription_status'] === null ? null : (string) $data['subscription_status'];
        }
        if (array_key_exists('subscription_plan', $data)) {
            $organization->subscription_plan = $data['subscription_plan'] === null ? null : (string) $data['subscription_plan'];
        }
        if (array_key_exists('plan_monthly_price_cents', $data)) {
            $organization->plan_monthly_price_cents = $data['plan_monthly_price_cents'] === null ? null : (int) $data['plan_monthly_price_cents'];
        }
        if (array_key_exists('billing_cycle', $data)) {
            $organization->billing_cycle = $data['billing_cycle'] === null || (string) $data['billing_cycle'] === ''
                ? $organization->billing_cycle
                : (string) $data['billing_cycle'];
        }
        if (array_key_exists('trial_ends_at', $data)) {
            $organization->trial_ends_at = $data['trial_ends_at'];
        }
        if (array_key_exists('subscribed_at', $data)) {
            $organization->subscribed_at = $data['subscribed_at'];
        }
        if (array_key_exists('subscription_canceled_at', $data)) {
            $organization->subscription_canceled_at = $data['subscription_canceled_at'];
        }
        if (array_key_exists('suspended_at', $data)) {
            $organization->suspended_at = $data['suspended_at'];
        }
        if (array_key_exists('health_score', $data)) {
            $organization->health_score = $data['health_score'] === null ? null : (int) $data['health_score'];
        }
        $organization->save();
        $organization->refresh();

        $after = $organization->only([
            'name',
            'slug',
            'timezone',
            'retention_profile',
            'business_type',
            'business_category_uuid',
            'team_member_limit',
            'subscription_status',
            'subscription_plan',
            'plan_monthly_price_cents',
            'billing_cycle',
            'trial_ends_at',
            'subscribed_at',
            'subscription_canceled_at',
            'suspended_at',
            'health_score',
        ]);

        if ($after !== $before) {
            $this->auditLogger->log(
                AuditAction::OrganizationUpdated,
                $actor,
                ActorType::User,
                'organization',
                (string) $organization->uuid,
                $before,
                $after,
                null,
                (int) $organization->id,
            );
        }

        return $organization;
    }
}
