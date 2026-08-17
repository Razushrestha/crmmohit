<?php

namespace App\Http\Requests\Platform;

use Illuminate\Foundation\Http\FormRequest;
use App\Models\PlatformIndustry;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

class StorePlatformOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v): void {
            if (! PlatformIndustry::hasSelectableForNewOrganization()) {
                $v->errors()->add(
                    'business_category_uuid',
                    'Register at least one active business type (Business registry) before creating organizations.',
                );
            }
        });
    }

    protected function passedValidation(): void
    {
        $uuid = $this->input('business_category_uuid');
        if (! is_string($uuid) || $uuid === '') {
            return;
        }

        $key = PlatformIndustry::query()->where('uuid', $uuid)->value('key');
        if (is_string($key) && $key !== '') {
            $this->merge(['business_type' => $key]);
        }
    }

    protected function prepareForValidation(): void
    {
        if (! $this->has('referral_code')) {
            return;
        }
        $raw = $this->input('referral_code');
        if (! is_string($raw)) {
            return;
        }
        $normalized = strtoupper(trim($raw));

        $this->merge([
            'referral_code' => $normalized === '' ? null : $normalized,
        ]);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => [
                'nullable',
                'string',
                'max:120',
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('organizations', 'slug'),
            ],
            'timezone' => ['required', 'string', 'max:100', 'timezone'],
            'retention_profile' => [
                'nullable',
                'string',
                'max:20',
                Rule::in(['standard', 'strict', 'extended']),
            ],
            'business_category_uuid' => [
                'required',
                'uuid',
                Rule::exists('platform_industries', 'uuid')->where(
                    static fn ($query) => $query->where('status', PlatformIndustry::STATUS_ACTIVE)
                        ->where('is_active', true)
                ),
            ],
            'team_member_limit' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'subscription_status' => ['nullable', 'string', Rule::in(['trialing', 'active', 'past_due', 'canceled', 'suspended'])],
            'subscription_plan' => ['nullable', 'string', 'max:64'],
            'plan_monthly_price_cents' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'billing_cycle' => ['nullable', 'string', Rule::in(['monthly', 'annual'])],
            'trial_ends_at' => ['nullable', 'date'],
            'subscribed_at' => ['nullable', 'date'],
            'subscription_canceled_at' => ['nullable', 'date'],
            'health_score' => ['nullable', 'integer', 'min:0', 'max:100'],
            'referral_code' => [
                'nullable',
                'string',
                'size:10',
                Rule::exists('users', 'referral_code')->where(
                    static fn ($q) => $q->where('is_platform', false)
                        ->where('user_type', 'internal')
                ),
            ],
            'billing_email' => ['nullable', 'string', 'email', 'max:255'],
            'primary_admin_name' => ['required', 'string', 'max:255'],
            'primary_admin_email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->whereNull('deleted_at'),
            ],
            'primary_admin_password' => ['nullable', 'string', 'confirmed', Password::min(8)],
        ];
    }
}
