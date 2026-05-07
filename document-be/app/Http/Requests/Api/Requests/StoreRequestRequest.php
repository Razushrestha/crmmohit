<?php

namespace App\Http\Requests\Api\Requests;

use App\Models\DocumentLibraryItem;
use App\Models\DocumentRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', DocumentRequest::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'template_uuid' => ['nullable', 'uuid', 'exists:templates,uuid'],
            'assigned_broker_uuid' => ['nullable', 'uuid', 'exists:users,uuid'],
            'due_at' => ['required', 'date', 'after:now'],
            'allow_portal_upload_after_due_at' => ['required', 'boolean'],

            'primary_applicant.name' => ['required', 'string', 'max:180'],
            'primary_applicant.email' => ['nullable', 'email:rfc', 'max:180'],
            'primary_applicant.phone' => ['nullable', 'string', 'max:32'],
            'primary_applicant.loan_scenario' => ['nullable', 'string', 'max:120'],
            'primary_applicant.notes' => ['nullable', 'string', 'max:2000'],

            'has_secondary_applicant' => ['sometimes', 'boolean'],
            'secondary_applicant.name' => ['nullable', 'required_if:has_secondary_applicant,true', 'string', 'max:180'],
            'secondary_applicant.email' => ['nullable', 'email:rfc', 'max:180'],
            'secondary_applicant.phone' => ['nullable', 'string', 'max:32'],

            // Manual path: at least one document. With a template, an empty
            // array/omission means "use the template as-is"; a non-empty array
            // must match the template row count (enforced in {@see \App\Actions\Requests\CreateRequest}).
            'documents' => ['nullable', 'array', 'max:200'],
            'documents.*.name' => ['required', 'string', 'max:180'],
            'documents.*.category' => ['nullable', 'string', 'max:120'],
            'documents.*.description' => ['nullable', 'string', 'max:1000'],
            'documents.*.is_required' => ['sometimes', 'boolean'],
            'documents.*.applies_to_primary' => ['sometimes', 'boolean'],
            'documents.*.applies_to_secondary' => ['sometimes', 'boolean'],
            'documents.*.accepted_formats' => ['nullable', 'array'],
            'documents.*.accepted_formats.*' => ['string', 'in:pdf,jpg,jpeg,png,docx,doc,xlsx'],
            'documents.*.max_size_mb' => ['sometimes', 'integer', 'min:1', 'max:100'],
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

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v): void {
            $docs = $this->input('documents');
            if (! empty($this->input('template_uuid'))) {
                return;
            }
            if (! is_array($docs) || count($docs) < 1) {
                $v->errors()->add(
                    'documents',
                    'Add at least one document, or select a template.',
                );
            }
        });
    }

    public function messages(): array
    {
        return [
            'primary_applicant.email.required_without_all' => 'Provide either an email or a phone number so we can contact the applicant.',
        ];
    }
}
