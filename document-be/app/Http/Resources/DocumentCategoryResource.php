<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\DocumentCategory */
class DocumentCategoryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->uuid,
            'is_default' => $this->organization_id === null,
            'business_type' => $this->business_type,
            'name' => (string) $this->name,
            'position' => (int) ($this->position ?? 0),
            'status' => (string) ($this->status ?? 'active'),
            'published_to_all_businesses' => (bool) ($this->published_to_all_businesses ?? false),
            'visible_to_tenants' => (bool) ($this->visible_to_tenants ?? false),
            'linked_documents_count' => (int) ($this->linked_documents_count ?? 0),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
