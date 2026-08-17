<?php

namespace App\Policies;

use App\Domain\Enums\AppPermission;
use App\Models\Document;
use App\Models\User;

class DocumentPolicy
{
    public function view(User $user, Document $document): bool
    {
        return $user->hasAnyRole(['admin', 'broker', 'operations'])
            && $user->organization_id === $document->request?->organization_id;
    }

    /** Approve / reject / request replacement. */
    public function review(User $user, Document $document): bool
    {
        return $user->hasAnyRole(['admin', 'broker'])
            && $user->organization_id === $document->request?->organization_id;
    }

    /** Strip applicant uploads from the line item (admin permission). */
    public function delete(User $user, Document $document): bool
    {
        if (! $user->hasPermissionTo(AppPermission::DocumentsDelete->value)) {
            return false;
        }

        if (! $this->view($user, $document)) {
            return false;
        }

        return $document->files()->exists();
    }
}
