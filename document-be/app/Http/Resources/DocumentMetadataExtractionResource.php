<?php

namespace App\Http\Resources;

use App\Models\DocumentMetadataExtraction;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin DocumentMetadataExtraction */
class DocumentMetadataExtractionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'status' => $this->status,
            'document_type' => $this->document_type,
            'ocr_provider' => $this->ocr_provider,
            'ai_provider' => $this->ai_provider,
            'extracted_data' => $this->extracted_data ?? [],
            'override_data' => $this->override_data ?? [],
            'resolved_data' => $this->resolvedData(),
            'confidence_scores' => $this->confidence_scores ?? [],
            'overall_confidence' => $this->overall_confidence !== null ? (float) $this->overall_confidence : null,
            'override_reason' => $this->override_reason,
            'error_message' => $this->error_message,
            'processed_at' => optional($this->processed_at)->toIso8601String(),
            'overridden_at' => optional($this->overridden_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
