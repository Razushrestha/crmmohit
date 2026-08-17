<?php

namespace App\Services\Documents;

use App\Models\Document;
use App\Models\DocumentFilenameTemplate;
use App\Models\DocumentFile;
use App\Models\DocumentMetadataExtraction;
use Carbon\Carbon;
use Illuminate\Support\Str;

class DownloadFilenameBuilder
{
    public function build(Document $document, DocumentFile $file): string
    {
        $latestExtraction = $document->metadataExtractions()->latest()->first();
        $resolved = $latestExtraction instanceof DocumentMetadataExtraction
            ? $latestExtraction->resolvedData()
            : [];
        $documentType = (string) ($latestExtraction?->document_type ?: $this->inferDocumentType($document));

        $configured = $this->configuredTemplate($document, $documentType);
        if ($configured !== null && $configured !== '') {
            return $this->interpolateTemplate($configured, $document, $resolved);
        }

        $name = Str::lower((string) $document->name);
        $fullName = $this->slugWords((string) $document->request->primary_applicant_name);
        $firstName = $this->slugWords(explode(' ', trim((string) $document->request->primary_applicant_name))[0] ?? 'Client');
        $today = Carbon::now()->format('Y-m-d');

        if (str_contains($name, 'driver') || str_contains($name, 'licence') || str_contains($name, 'license')) {
            return "DL_{$fullName}_{$today}.pdf";
        }
        if (str_contains($name, 'payslip')) {
            $org = $this->slugWords((string) ($document->request->template_name ?: 'Organization'));

            return "Payslip_{$firstName}_{$org}_{$today}_{$today}.pdf";
        }
        if (str_contains($name, 'bank')) {
            return "BankStmt_{$fullName}_Bank_{$today}_{$today}.pdf";
        }
        if (str_contains($name, 'passport')) {
            return "Passport_{$fullName}_{$today}.pdf";
        }
        if (str_contains($name, 'tax') || str_contains($name, 'noa')) {
            return 'TaxReturn_'.$fullName.'_'.Carbon::now()->format('Y').'.pdf';
        }
        if (str_contains($name, 'employment')) {
            return "EmploymentLetter_{$fullName}_Company.pdf";
        }
        if (str_contains($name, 'utility')) {
            return "UtilityBill_{$fullName}_Provider_{$today}.pdf";
        }

        $base = pathinfo((string) $file->filename, PATHINFO_FILENAME);
        $safe = $this->slugWords((string) $base);

        return ($safe !== '' ? $safe : 'Document').'_'.$fullName.'.pdf';
    }

    private function configuredTemplate(Document $document, string $documentType): ?string
    {
        $userId = auth()->id();

        $adminScoped = DocumentFilenameTemplate::query()
            ->where('organization_id', $document->request->organization_id)
            ->where('document_type', $documentType)
            ->where('is_active', true)
            ->where('user_id', $userId)
            ->value('template');
        if (is_string($adminScoped) && $adminScoped !== '') {
            return $adminScoped;
        }

        $orgDefault = DocumentFilenameTemplate::query()
            ->where('organization_id', $document->request->organization_id)
            ->where('document_type', $documentType)
            ->where('is_active', true)
            ->whereNull('user_id')
            ->value('template');

        return is_string($orgDefault) ? $orgDefault : null;
    }

    private function interpolateTemplate(string $template, Document $document, array $resolved): string
    {
        $fullName = $this->slugWords((string) ($resolved['full_name'] ?? $document->request->primary_applicant_name));
        $firstName = explode('_', $fullName)[0] ?? 'Client';
        $today = Carbon::now()->format('Y-m-d');
        $year = Carbon::now()->format('Y');
        $expiry = $this->slugWords((string) ($resolved['expiry_date'] ?? ''));
        $employer = $this->slugWords((string) ($resolved['employer'] ?? $resolved['company_name'] ?? ''));

        $replaced = strtr($template, [
            '{full_name}' => $fullName,
            '{first_name}' => $this->slugWords((string) $firstName),
            '{today}' => $today,
            '{year}' => $year,
            '{expiry_date}' => $expiry,
            '{employer}' => $employer,
        ]);

        $safe = $this->slugWords(pathinfo($replaced, PATHINFO_FILENAME));

        return ($safe !== '' ? $safe : 'Document').'.pdf';
    }

    private function inferDocumentType(Document $document): string
    {
        $seed = Str::lower($document->name.' '.$document->category);

        return match (true) {
            str_contains($seed, 'driver'), str_contains($seed, 'licence') => 'drivers_license',
            str_contains($seed, 'passport') => 'passport',
            str_contains($seed, 'payslip') => 'payslip',
            str_contains($seed, 'bank') => 'bank_statement',
            str_contains($seed, 'tax') => 'tax_return',
            default => 'generic_document',
        };
    }

    private function slugWords(string $value): string
    {
        $clean = preg_replace('/[^A-Za-z0-9]+/', '_', trim($value));
        $clean = trim((string) $clean, '_');

        return $clean !== '' ? $clean : 'Unknown';
    }
}
