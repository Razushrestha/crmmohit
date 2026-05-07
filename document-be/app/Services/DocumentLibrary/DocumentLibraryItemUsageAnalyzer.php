<?php

namespace App\Services\DocumentLibrary;

use App\Models\Document;
use App\Models\DocumentLibraryItem;
use App\Models\DocumentRequest;
use Illuminate\Database\Eloquent\Builder;

/**
 * Detects whether a tenant {@see DocumentLibraryItem} is referenced by in-flight
 * requests or has historical applicant/broker activity, for safe archive/delete flows.
 *
 * Legacy rows may lack {@see Document::document_library_item_id}; those are matched by
 * organization + denormalised name + category (same rules as request snapshots).
 */
final class DocumentLibraryItemUsageAnalyzer
{
    /** Request states where removing a live checklist slot would strand applicants. */
    private const ACTIVE_REQUEST_STATES = [
        'draft',
        'sent',
        'viewed',
        'in_progress',
        'awaiting_review',
        'rejected',
    ];

    public function countActiveRequests(DocumentLibraryItem $item): int
    {
        if ($item->organization_id === null) {
            return 0;
        }

        return DocumentRequest::query()
            ->where('organization_id', $item->organization_id)
            ->whereNull('deleted_at')
            ->whereIn('state', self::ACTIVE_REQUEST_STATES)
            ->whereHas('documents', fn (Builder $q) => self::scopeDocumentsMatchingLibraryItem($q, $item))
            ->count();
    }

    public function hasHistoricalSubmissions(DocumentLibraryItem $item): bool
    {
        if ($item->organization_id === null) {
            return false;
        }

        return Document::query()
            ->whereHas('request', static function (Builder $q) use ($item): void {
                $q->where('organization_id', $item->organization_id)
                    ->whereNull('deleted_at');
            })
            ->where(static function (Builder $q) use ($item): void {
                self::scopeDocumentsMatchingLibraryItem($q, $item);
            })
            ->where(static function (Builder $q): void {
                $q->whereHas('files')
                    ->orWhereHas('metadataExtractions')
                    ->orWhere('status', '!=', Document::STATUS_REQUESTED);
            })
            ->exists();
    }

    private static function scopeDocumentsMatchingLibraryItem(Builder $query, DocumentLibraryItem $item): void
    {
        $query->where(function (Builder $q) use ($item): void {
            $q->where('document_library_item_id', $item->id)
                ->orWhere(function (Builder $legacy) use ($item): void {
                    $legacy->whereNull('document_library_item_id')
                        ->where('name', $item->name);
                    if ($item->category !== null && $item->category !== '') {
                        $legacy->where('category', $item->category);
                    } else {
                        $legacy->whereNull('category');
                    }
                });
        });
    }
}
