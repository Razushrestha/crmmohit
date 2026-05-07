<?php

namespace App\Http\Resources\Portal;

use App\Models\Document;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Applicant-facing document slot. Exposes only fields that help the
 * applicant fulfil the request — no internal IDs beyond the UUID.
 *
 * @mixin Document
 */
class PortalDocumentResource extends JsonResource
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
            // Surface rejection reason so the applicant knows what to fix.
            'reject_reason' => $this->reject_reason,
            'active_file' => $this->when(
                $this->status !== Document::STATUS_NOT_APPLICABLE
                    && $this->relationLoaded('activeFile'),
                function () {
                    if ($this->activeFile === null) {
                        return null;
                    }

                    return [
                        'filename' => $this->activeFile->filename,
                        'size_bytes' => (int) $this->activeFile->size_bytes,
                        'uploaded_at' => optional($this->activeFile->uploaded_at)->toIso8601String(),
                        'virus_scan_status' => (string) $this->activeFile->virus_scan_status,
                    ];
                },
            ),
        ];
    }
}
