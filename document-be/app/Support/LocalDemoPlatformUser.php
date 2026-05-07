<?php

namespace App\Support;

use App\Models\User;

/**
 * Keeps the seeded platform operator row healthy for local password login.
 *
 * MySQL allows multiple rows with the same email when organization_id IS NULL (NULL is distinct in UNIQUE).
 * Soft-deleted rows are invisible to updateOrCreate(), which can strand accounts or create confusing duplicates.
 */
final class LocalDemoPlatformUser
{
    /**
     * Restore trashed platform operators with this email, then keep a single active row (newest id wins).
     */
    public static function restoreTrashedAndDedupe(string $email): void
    {
        $normalized = strtolower(trim($email));

        User::withoutGlobalScope('organization')
            ->onlyTrashed()
            ->whereRaw('LOWER(email) = ?', [$normalized])
            ->whereNull('organization_id')
            ->where('is_platform', true)
            ->restore();

        $rows = User::withoutGlobalScope('organization')
            ->whereRaw('LOWER(email) = ?', [$normalized])
            ->whereNull('organization_id')
            ->where('is_platform', true)
            ->orderByDesc('id')
            ->get();

        if ($rows->count() <= 1) {
            return;
        }

        foreach ($rows->skip(1) as $duplicate) {
            $duplicate->forceDelete();
        }
    }
}
