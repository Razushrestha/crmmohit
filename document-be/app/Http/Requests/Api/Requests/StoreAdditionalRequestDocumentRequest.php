<?php

namespace App\Http\Requests\Api\Requests;

use App\Models\DocumentRequest;
use Illuminate\Foundation\Http\FormRequest;

class StoreAdditionalRequestDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var DocumentRequest|null $requestModel */
        $requestModel = $this->route('request');

        return $requestModel !== null
            && ($this->user()?->can('requestAdditionalDocument', $requestModel) ?? false);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:1', 'max:180'],
            'category' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_required' => ['sometimes', 'boolean'],
            'applies_to_primary' => ['sometimes', 'boolean'],
            'applies_to_secondary' => ['sometimes', 'boolean'],
            'accepted_formats' => ['nullable', 'array'],
            'accepted_formats.*' => ['string', 'max:20'],
            'max_size_mb' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'notify_channels' => ['sometimes', 'array', 'min:1'],
            'notify_channels.*' => ['string', 'in:email,sms'],
        ];
    }
}
