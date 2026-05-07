<?php

namespace App\Services\Documents;

use App\Models\Document;

class DocumentMetadataTypeResolver
{
    public function resolve(Document $document, string $ocrText): string
    {
        $seed = strtolower($document->name.' '.$document->category.' '.$ocrText);

        return match (true) {
            str_contains($seed, 'driver'), str_contains($seed, 'licence') => 'drivers_license',
            str_contains($seed, 'passport') => 'passport',
            str_contains($seed, 'payslip'), str_contains($seed, 'salary') => 'payslip',
            str_contains($seed, 'bank statement'), str_contains($seed, 'bsb') => 'bank_statement',
            str_contains($seed, 'tax return') => 'tax_return',
            default => 'generic_document',
        };
    }
}
