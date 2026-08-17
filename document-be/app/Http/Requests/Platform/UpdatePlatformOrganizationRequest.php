<?php

namespace App\Http\Requests\Platform;

use App\Models\Organization;
use App\Models\PlatformIndustry;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePlatformOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function passedValidation(): void
    {
        if (! $this->filled('business_category_uuid')) {
            return;
        }

        $uuid = (string) $this->input('business_category_uuid');
        $key = PlatformIndustry::query()->where('uuid', $uuid)->value('key');
        if (is_string($key) && $key !== '') {
            $this->merge(['business_type' => $key]);
        }
    }

    public function rules(): array
    {
        $organization = $this->route('organization');
        if (! $organization instanceof Organization) {
            $organization = null;
        }

        $slugRule = [
            'sometimes',
            'string',
            'max:120',
            'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
        ];
        if ($organization !== null) {
            $slugRule[] = Rule::unique('organizations', 'slug')
                ->ignore($organization->id);
        } else {
            $slugRule[] = Rule::unique('organizations', 'slug');
        }

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'slug' => $slugRule,
            'timezone' => ['sometimes', 'string', 'max:100', 'timezone'],
            'retention_profile' => [
                'sometimes',
                'string',
                'max:20',
                Rule::in(['standard', 'strict', 'extended']),
            ],
            'business_category_uuid' => [
                'sometimes',
                'nullable',
                'uuid',
                Rule::exists('platform_industries', 'uuid')->where(
                    static fn ($query) => $query->where('status', PlatformIndustry::STATUS_ACTIVE)
                        ->where('is_active', true)
                ),
            ],
            'business_type' => [
                'sometimes',
                'nullable',
                'string',
                'max:64',
                Rule::exists(PlatformIndustry::class, 'key')->where(
                    static fn ($query) => $query->where('is_active', true)
                        ->where('status', PlatformIndustry::STATUS_ACTIVE)
                ),
            ],
            'team_member_limit' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:10000'],
            'subscription_status' => ['sometimes', 'nullable', 'string', Rule::in(['trialing', 'active', 'past_due', 'canceled', 'suspended'])],
            'subscription_plan' => ['sometimes', 'nullable', 'string', 'max:64'],
            'plan_monthly_price_cents' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100000000'],
            'billing_cycle' => ['sometimes', 'nullable', 'string', Rule::in(['monthly', 'annual'])],
            'trial_ends_at' => ['sometimes', 'nullable', 'date'],
            'subscribed_at' => ['sometimes', 'nullable', 'date'],
            'subscription_canceled_at' => ['sometimes', 'nullable', 'date'],
            'health_score' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100'],
        ];
    }
}
