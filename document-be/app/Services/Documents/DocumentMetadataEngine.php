<?php

namespace App\Services\Documents;

use App\Models\Document;
use App\Models\DocumentFile;
use App\Models\DocumentMetadataExtraction;
use RuntimeException;

class DocumentMetadataEngine
{
    public function __construct(
        private readonly OcrTextExtractor $ocr,
        private readonly DocumentMetadataTypeResolver $typeResolver,
        private readonly DocumentMetadataAiExtractor $aiExtractor,
    ) {}

    public function process(Document $document, DocumentFile $file): DocumentMetadataExtraction
    {
        $extraction = DocumentMetadataExtraction::create([
            'organization_id' => $document->request->organization_id,
            'document_id' => $document->id,
            'document_file_id' => $file->id,
            'status' => 'processing',
        ]);

        try {
            $ocrText = $this->ocr->extract($file);
            if ($ocrText === '') {
                throw new RuntimeException('OCR produced empty text.');
            }

            $documentType = $this->typeResolver->resolve($document, $ocrText);
            $result = $this->aiExtractor->extract($documentType, $ocrText);

            $extraction->update([
                'status' => 'completed',
                'document_type' => $documentType,
                'ocr_provider' => 'system',
                'ai_provider' => $result['provider'] ?? 'unknown',
                'ocr_text' => $ocrText,
                'extracted_data' => $result['fields'] ?? [],
                'confidence_scores' => $result['confidence'] ?? [],
                'overall_confidence' => round(((float) ($result['overall_confidence'] ?? 0)) * 100, 2),
                'processed_at' => now(),
                'error_message' => null,
            ]);
        } catch (\Throwable $e) {
            $extraction->update([
                'status' => 'failed',
                'error_message' => $e->getMessage(),
                'processed_at' => now(),
            ]);
            throw $e;
        }

        return $extraction->fresh();
    }
}
