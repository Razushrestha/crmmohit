<?php

namespace App\Policies;

use App\Domain\Enums\AppPermission;
use App\Models\Template;
use App\Models\User;

/**
 * Templates: brokers and admins can create and update (incl. reminder
 * schedule). Admins also archive / delete. Operations remain read-only
 * for templates.
 *
 * Tenant enforcement: the `BelongsToOrganization` global scope already
 * filters models by org, so we only need to guard role here.
 */
class TemplatePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->isInternal($user);
    }

    public function view(User $user, Template $template): bool
    {
        return $this->isInternal($user) && ($this->sameOrg($user, $template) || $template->organization_id === null);
    }

    public function create(User $user): bool
    {
        return $this->canAuthorTemplate($user);
    }

    public function update(User $user, Template $template): bool
    {
        return $this->canAuthorTemplate($user) && $this->sameOrg($user, $template);
    }

    public function archive(User $user, Template $template): bool
    {
        return $user->hasRole('admin') && $this->sameOrg($user, $template);
    }

    public function delete(User $user, Template $template): bool
    {
        return $user->hasRole('admin') && $this->sameOrg($user, $template);
    }

    public function restore(User $user, Template $template): bool
    {
        return $this->sameOrg($user, $template)
            && $user->can(AppPermission::RecycleBinView->value);
    }

    private function isInternal(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'broker', 'operations']);
    }

    private function canAuthorTemplate(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'broker']);
    }

    private function sameOrg(User $user, Template $template): bool
    {
        return $user->organization_id === $template->organization_id;
    }
}
