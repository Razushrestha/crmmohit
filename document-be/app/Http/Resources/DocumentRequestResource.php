<?php

namespace App\Http\Resources;

use App\Models\DocumentRequest;
use App\Support\Templates\ReminderSchedule;
use App\Support\Requests\DocumentRequestProgress;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/**
 * @mixin DocumentRequest
 */
class DocumentRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $state = $this->state;

        return [
            'id' => $this->uuid,
            'reference' => 'REQ-'.strtoupper(Str::limit(str_replace('-', '', $this->uuid), 6, '')),
            'is_overdue' => $this->resource->isOverdue(),
            'template_id' => $this->template?->uuid,
            'template_name' => $this->template_name,
            'state' => [
                'value' => (string) $state,
                'label' => $state?->label(),
                'color' => $state?->color(),
                'is_terminal' => (bool) $state?->isTerminal(),
            ],
            'primary_applicant' => [
                'name' => $this->primary_applicant_name,
                'email' => $this->primary_applicant_email,
                'phone' => $this->primary_applicant_phone,
            ],
            'has_secondary_applicant' => (bool) $this->has_secondary_applicant,
            'secondary_applicant' => $this->when((bool) $this->has_secondary_applicant, fn () => [
                'name' => $this->secondary_applicant_name,
                'email' => $this->secondary_applicant_email,
                'phone' => $this->secondary_applicant_phone,
            ]),
            'loan_scenario' => $this->loan_scenario,
            'notes' => $this->notes,
            'assigned_broker' => $this->whenLoaded('assignedBroker', fn () => [
                'id' => $this->assignedBroker?->uuid,
                'name' => $this->assignedBroker?->name,
                'email' => $this->assignedBroker?->email,
            ]),
            'created_by' => $this->whenLoaded('creator', fn () => [
                'id' => $this->creator?->uuid,
                'name' => $this->creator?->name,
            ]),
            'due_at' => optional($this->due_at)->toIso8601String(),
            'allow_portal_upload_after_due_at' => $this->allow_portal_upload_after_due_at,
            'sent_at' => optional($this->sent_at)->toIso8601String(),
            'viewed_at' => optional($this->viewed_at)->toIso8601String(),
            'completed_at' => optional($this->completed_at)->toIso8601String(),
            'expired_at' => optional($this->expired_at)->toIso8601String(),
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
            'applicant_message_count' => (int) ($this->resource->portal_message_count ?? 0),
            'reminder_schedule_override' => $this->reminder_schedule_override,
            'reminder_channels_override' => $this->reminder_channels_override,
            'escalation_after_days_override' => $this->escalation_after_days_override,
            'escalation_recipient_override' => $this->escalation_recipient_override,
            'effective_reminder_schedule' => ReminderSchedule::effective(
                $this->reminder_schedule_override ?? $this->template?->reminder_schedule
            ),
            'effective_reminder_channels' => ReminderSchedule::effectiveChannels(
                $this->reminder_channels_override ?? $this->template?->reminder_channels
            ),
            'documents' => DocumentResource::collection($this->whenLoaded('documents')),
            'comments' => CommentResource::collection($this->whenLoaded('comments')),
            'progress' => $this->when(
                $this->relationLoaded('documents'),
                fn () => DocumentRequestProgress::forModel($this->resource),
            ),
        ];
    }
}
