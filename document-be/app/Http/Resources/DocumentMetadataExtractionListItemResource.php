<?php

namespace App\Http\Resources;

use App\Models\DocumentMetadataExtraction;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/**
 * @mixin DocumentMetadataExtraction
 */
class DocumentMetadataExtractionListItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $doc = $this->document;
        $req = $doc?->request;

        $reference = null;
        if ($req !== null) {
            $reference = 'REQ-'.strtoupper(Str::limit(str_replace('-', '', (string) $req->uuid), 6, ''));
        }

        return [
            'id' => $this->uuid,
            'status' => $this->status,
            'document_type' => $this->document_type,
            'overall_confidence' => $this->overall_confidence !== null ? (float) $this->overall_confidence : null,
            'error_message' => $this->error_message,
            'processed_at' => optional($this->processed_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
            'document_uuid' => $doc?->uuid,
            'document_name' => $doc?->name,
            'request_uuid' => $req?->uuid,
            'request_reference' => $reference,
            'primary_applicant_name' => $req?->primary_applicant_name,
        ];
    }
}
