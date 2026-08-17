<?php

namespace App\Http\Requests\Api\Templates;

use App\Models\DocumentLibraryItem;
use App\Models\Template;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Template::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:2000'],
            'default_due_days' => ['required', 'integer', 'min:1', 'max:365'],
            'reminder_schedule' => ['nullable', 'array'],
            'reminder_schedule.*' => ['integer', 'min:1', 'max:90'],
            'reminder_channels' => ['nullable', 'array'],
            'reminder_channels.*' => ['string', 'in:email,sms'],

            'documents' => ['required', 'array', 'min:1', 'max:100'],
            'documents.*.name' => ['required', 'string', 'max:180'],
            'documents.*.category' => ['nullable', 'string', 'max:120'],
            'documents.*.description' => ['nullable', 'string', 'max:1000'],
            'documents.*.is_required' => ['sometimes', 'boolean'],
            'documents.*.applies_to_primary' => ['sometimes', 'boolean'],
            'documents.*.applies_to_secondary' => ['sometimes', 'boolean'],
            'documents.*.accepted_formats' => ['nullable', 'array'],
            'documents.*.accepted_formats.*' => ['string', 'in:pdf,jpg,jpeg,png,docx,doc,xlsx'],
            'documents.*.max_size_mb' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'documents.*.visibility_rules' => ['nullable', 'array'],
            'documents.*.document_library_item_uuid' => [
                'nullable',
                'uuid',
                Rule::exists('document_library_items', 'uuid')->where(
                    fn ($q) => $q->where('organization_id', $this->user()?->organization_id)
                        ->where('status', DocumentLibraryItem::STATUS_ACTIVE)
                ),
            ],
        ];
    }
}
