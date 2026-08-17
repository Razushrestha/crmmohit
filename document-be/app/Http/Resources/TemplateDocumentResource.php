<?php

namespace App\Http\Resources;

use App\Models\TemplateDocument;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TemplateDocument
 */
class TemplateDocumentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'document_library_item_id' => $this->whenLoaded(
                'libraryItem',
                fn () => $this->libraryItem?->uuid,
            ),
            'name' => $this->name,
            'category' => $this->category,
            'description' => $this->description,
            'is_required' => (bool) $this->is_required,
            'applies_to_primary' => (bool) $this->applies_to_primary,
            'applies_to_secondary' => (bool) $this->applies_to_secondary,
            'accepted_formats' => $this->accepted_formats,
            'max_size_mb' => (int) $this->max_size_mb,
            'position' => (int) $this->position,
            'visibility_rules' => $this->visibility_rules,
        ];
    }
}
