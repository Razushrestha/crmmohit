<?php

namespace App\Http\Resources;

use App\Models\DocumentFile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin DocumentFile
 */
class DocumentFileResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'version' => (int) $this->version,
            'is_active' => (bool) $this->is_active,
            'filename' => $this->filename,
            'mime_type' => $this->mime_type,
            'size_bytes' => (int) $this->size_bytes,
            'virus_scan_status' => $this->virus_scan_status,
            'uploaded_at' => optional($this->uploaded_at)->toIso8601String(),
            // Never emit `uploaded_by: null` — `whenLoaded` + null relation
            // produced that and broke clients that expect the key omitted or an object.
            'uploaded_by' => $this->when(
                $this->relationLoaded('uploadedBy') && $this->uploadedBy !== null,
                fn () => [
                    'id' => $this->uploadedBy->uuid,
                    'name' => $this->uploadedBy->name,
                ],
            ),
        ];
    }
}
