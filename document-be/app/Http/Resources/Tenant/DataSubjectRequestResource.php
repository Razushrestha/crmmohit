<?php

namespace App\Http\Resources\Tenant;

use App\Models\DataSubjectRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin DataSubjectRequest
 */
class DataSubjectRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'subject_type' => $this->subject_type,
            'subject_name' => $this->subject_name,
            'subject_email' => $this->subject_email,
            'request_type' => $this->request_type,
            'status' => $this->status,
            'legal_region' => $this->legal_region,
            'request_notes' => $this->request_notes,
            'resolution_notes' => $this->resolution_notes,
            'result_payload' => $this->result_payload,
            'due_at' => optional($this->due_at)->toIso8601String(),
            'completed_at' => optional($this->completed_at)->toIso8601String(),
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
            'requested_by' => $this->when(
                $this->relationLoaded('requestedBy') && $this->requestedBy,
                fn () => [
                    'id' => $this->requestedBy?->uuid,
                    'name' => $this->requestedBy?->name,
                    'email' => $this->requestedBy?->email,
                ],
            ),
        ];
    }
}
