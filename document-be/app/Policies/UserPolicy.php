<?php

namespace App\Policies;

use App\Models\User;

/**
 * Self-service profile rules: users may only act on their own record.
 * Email changes are not exposed here (verification flow TBD).
 */
class UserPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->isInternal($actor) && $actor->can('users.view');
    }

    public function create(User $actor): bool
    {
        return $this->isInternal($actor) && $actor->can('users.manage');
    }

    public function update(User $actor, User $subject): bool
    {
        return $this->isInternal($actor)
            && $this->isInternal($subject)
            && $actor->organization_id === $subject->organization_id
            && $actor->can('users.manage');
    }

    public function delete(User $actor, User $subject): bool
    {
        return $this->update($actor, $subject);
    }

    public function updateProfile(User $actor, User $subject): bool
    {
        return $actor->id === $subject->id;
    }

    public function changePassword(User $actor, User $subject): bool
    {
        if ($actor->id !== $subject->id) {
            return false;
        }

        $hash = $subject->getAuthPassword();

        return is_string($hash) && $hash !== '';
    }

    private function isInternal(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'broker', 'operations']);
    }
}
