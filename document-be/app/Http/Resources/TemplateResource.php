<?php

namespace App\Http\Resources;

use App\Models\Template;
use App\Support\Templates\ReminderSchedule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Template
 */
class TemplateResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'is_default' => $this->organization_id === null,
            'business_type' => $this->business_type,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'default_due_days' => (int) $this->default_due_days,
            'reminder_schedule' => $this->reminder_schedule,
            'reminder_channels' => ReminderSchedule::effectiveChannels($this->reminder_channels),
            'effective_reminder_schedule' => ReminderSchedule::effective($this->reminder_schedule),
            'reminder_uses_default' => ReminderSchedule::usesDefault($this->reminder_schedule),
            'reminder_channels_use_default' => ReminderSchedule::usesDefaultChannels($this->reminder_channels),
            'archived_at' => optional($this->archived_at)->toIso8601String(),
            'published_at' => optional($this->published_at)->toIso8601String(),
            'usage_count' => (int) ($this->requests_count ?? 0),
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
            'documents' => TemplateDocumentResource::collection($this->whenLoaded('documents')),
        ];
    }
}
