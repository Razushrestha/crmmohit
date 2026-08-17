<?php

namespace App\Http\Resources;

use App\Models\DocumentLibraryItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin DocumentLibraryItem
 */
class DocumentLibraryItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'is_default' => $this->organization_id === null,
            'business_type' => $this->business_type,
            'name' => $this->name,
            'category' => $this->category,
            'default_description' => $this->default_description,
            'applies_to_primary' => (bool) $this->applies_to_primary,
            'applies_to_secondary' => (bool) $this->applies_to_secondary,
            'accepted_formats' => $this->accepted_formats,
            'max_size_mb' => (int) $this->max_size_mb,
            'tags' => $this->tags,
            'status' => $this->status,
            'published_to_all_businesses' => (bool) ($this->published_to_all_businesses ?? false),
            'position' => (int) $this->position,
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
