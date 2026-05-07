<?php

namespace App\Http\Requests\Api\Onboarding;

use App\Models\PlatformIndustry;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SetBusinessTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'business_category_uuid' => [
                'required',
                'uuid',
                Rule::exists('platform_industries', 'uuid')->where(
                    static fn ($query) => $query->where('status', PlatformIndustry::STATUS_ACTIVE)
                ),
            ],
        ];
    }
}
