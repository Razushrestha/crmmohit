<?php

namespace App\Http\Requests\Platform;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePlatformConfigRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'module_toggles' => ['sometimes', 'array'],
            'module_toggles.*' => ['boolean'],
            'feature_flags' => ['sometimes', 'array'],
            'feature_flags.*' => ['boolean'],
            'workflow_defaults' => ['sometimes', 'array'],
            'workflow_defaults.default_due_days' => ['sometimes', 'integer', 'min:1', 'max:365'],
            'workflow_defaults.auto_reminder_days' => ['sometimes', 'integer', 'min:0', 'max:90'],
            'workflow_defaults.escalation_days' => ['sometimes', 'integer', 'min:0', 'max:180'],
            'sms_defaults' => ['sometimes', 'array'],
            'sms_defaults.provider' => ['sometimes', 'nullable', 'string', 'max:32'],
            'sms_defaults.from_number' => ['sometimes', 'nullable', 'string', 'max:32'],
            'retention_defaults' => ['sometimes', 'array'],
            'retention_defaults.default_profile' => ['sometimes', 'nullable', 'string', 'max:20'],
            'stripe_integration' => ['sometimes', 'array'],
            'stripe_integration.publishable_key' => ['sometimes', 'nullable', 'string', 'max:255'],
            'stripe_integration.secret_key' => ['sometimes', 'nullable', 'string', 'max:255'],
            'stripe_integration.webhook_signing_secret' => ['sometimes', 'nullable', 'string', 'max:255'],
            'stripe_integration.default_currency' => ['sometimes', 'nullable', 'string', 'size:3'],
            'stripe_integration.default_price_id' => ['sometimes', 'nullable', 'string', 'max:120'],
            'stripe_integration.is_active' => ['sometimes', 'boolean'],
            'billing_plans' => ['sometimes', 'array'],
            'billing_plans.*.id' => ['required_with:billing_plans', 'string', 'max:64'],
            'billing_plans.*.name' => ['required_with:billing_plans', 'string', 'max:100'],
            'billing_plans.*.description' => ['nullable', 'string', 'max:500'],
            'billing_plans.*.monthly_price_cents' => ['required_with:billing_plans', 'integer', 'min:0', 'max:999999999'],
            'billing_plans.*.max_users' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'billing_plans.*.max_documents' => ['nullable', 'integer', 'min:1', 'max:10000000'],
            'billing_plans.*.status' => ['nullable', 'string', 'in:active,draft,archived'],
            'billing_plans.*.features' => ['nullable', 'array'],
            'billing_plans.*.features.*' => ['string', 'max:120'],
            'coupon_codes' => ['sometimes', 'array'],
            'coupon_codes.*.id' => ['required_with:coupon_codes', 'string', 'max:80'],
            'coupon_codes.*.code' => ['required_with:coupon_codes', 'string', 'max:80'],
            'coupon_codes.*.discount_type' => ['required_with:coupon_codes', 'string', 'in:flat,percentage'],
            'coupon_codes.*.discount_value' => ['required_with:coupon_codes', 'numeric', 'min:0.01', 'max:9999999'],
            'coupon_codes.*.expires_at' => ['nullable', 'date'],
            'coupon_codes.*.usage_limit' => ['nullable', 'integer', 'min:1', 'max:10000000'],
            'coupon_codes.*.per_user_limit' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'coupon_codes.*.scope_type' => ['required_with:coupon_codes', 'string', 'in:all,business_type,business'],
            'coupon_codes.*.scope_value' => ['nullable', 'string', 'max:120'],
            'coupon_codes.*.status' => ['required_with:coupon_codes', 'string', 'in:active,inactive'],
            'coupon_codes.*.usage_count' => ['nullable', 'integer', 'min:0', 'max:10000000'],
            'coupon_codes.*.created_at' => ['nullable', 'date'],
            'coupon_codes.*.updated_at' => ['nullable', 'date'],
        ];
    }
}

