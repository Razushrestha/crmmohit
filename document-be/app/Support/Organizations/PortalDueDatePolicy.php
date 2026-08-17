<?php

namespace App\Support\Organizations;

use App\Models\DocumentRequest;
use App\Models\Organization;

final class PortalDueDatePolicy
{
    /**
     * When true (default), applicants may upload or mark documents unavailable after the due date.
     * When false, those portal actions are rejected once {@see DocumentRequest::$due_at} is in the past.
     */
    public static function allowsPortalActionsAfterDueDate(?Organization $organization): bool
    {
        if ($organization === null) {
            return true;
        }

        $settings = $organization->settings;
        if (! is_array($settings)) {
            return true;
        }

        $raw = data_get($settings, 'documents.allow_portal_upload_after_due_at');

        return match (true) {
            $raw === false => false,
            $raw === 'false', $raw === '0', $raw === 0 => false,
            default => true,
        };
    }

    public static function portalDocumentActionsBlocked(DocumentRequest $documentRequest): bool
    {
        if ($documentRequest->due_at === null || ! $documentRequest->due_at->isPast()) {
            return false;
        }

        $explicit = $documentRequest->allow_portal_upload_after_due_at;
        if ($explicit !== null) {
            return ! (bool) $explicit;
        }

        $documentRequest->loadMissing('organization');

        return ! self::allowsPortalActionsAfterDueDate($documentRequest->organization);
    }
}
