<?php

namespace App\Policies;

use App\Models\DocumentLibraryItem;
use App\Models\User;

class DocumentLibraryItemPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'broker', 'operations']);
    }

    public function view(User $user, DocumentLibraryItem $item): bool
    {
        return $this->viewAny($user) && $user->organization_id === $item->organization_id;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'broker']);
    }

    public function update(User $user, DocumentLibraryItem $item): bool
    {
        return $this->create($user) && $user->organization_id === $item->organization_id;
    }

    public function delete(User $user, DocumentLibraryItem $item): bool
    {
        return $user->hasRole('admin') && $user->organization_id === $item->organization_id;
    }
}
