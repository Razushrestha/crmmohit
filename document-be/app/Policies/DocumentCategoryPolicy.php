<?php

namespace App\Policies;

use App\Domain\Enums\UserRole;
use App\Models\DocumentCategory;
use App\Models\User;

class DocumentCategoryPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyRole([
            UserRole::Admin->value,
            UserRole::Broker->value,
            UserRole::Operations->value,
        ]);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole([
            UserRole::Admin->value,
            UserRole::Broker->value,
        ]);
    }

    public function update(User $user, DocumentCategory $category): bool
    {
        return $user->organization_id === $category->organization_id
            && $this->create($user);
    }

    public function delete(User $user, DocumentCategory $category): bool
    {
        return $user->organization_id === $category->organization_id
            && $user->hasRole(UserRole::Admin->value);
    }
}
