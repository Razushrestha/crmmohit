<?php

namespace App\Http\Resources;

use App\Models\Document;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Document
 */
class DocumentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'name' => $this->name,
            'category' => $this->category,
            'description' => $this->description,
            'is_required' => (bool) $this->is_required,
            'applies_to_primary' => (bool) $this->applies_to_primary,
            'applies_to_secondary' => (bool) $this->applies_to_secondary,
            'accepted_formats' => $this->accepted_formats,
            'max_size_mb' => (int) $this->max_size_mb,
            'position' => (int) $this->position,
            'status' => $this->status,
            'reject_reason' => $this->reject_reason,
            'approved_at' => optional($this->approved_at)->toIso8601String(),
            'rejected_at' => optional($this->rejected_at)->toIso8601String(),
            'created_at' => optional($this->created_at)->toIso8601String(),
            'active_file' => $this->whenLoaded('activeFile', function () {
                return $this->activeFile ? new DocumentFileResource($this->activeFile) : null;
            }),
            'files' => DocumentFileResource::collection($this->whenLoaded('files')),
        ];
    }
}
