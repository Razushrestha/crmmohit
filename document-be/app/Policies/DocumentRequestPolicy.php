<?php

namespace App\Policies;

use App\Domain\Enums\AppPermission;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Support\Tenancy\TenantContext;

/**
 * Broker scope is org-wide (ADR #7) — every internal user sees every
 * request in their org. Transitions and destructive actions are still
 * role-gated.
 */
class DocumentRequestPolicy
{
    public function viewAny(User $user): bool
    {
        if ($user->hasAnyRole(['admin', 'broker', 'operations'])) {
            return true;
        }

        return $this->platformOperatorMayUseTenantContext($user);
    }

    public function view(User $user, DocumentRequest $request): bool
    {
        return $this->viewAny($user) && $this->sameOrg($user, $request);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'broker']);
    }

    public function update(User $user, DocumentRequest $request): bool
    {
        if (! $this->sameOrg($user, $request)) {
            return false;
        }

        // Once sent, metadata edits are restricted to admins (notes and
        // reassignment still land on a separate endpoint for ops).
        if ((string) $request->state !== 'draft') {
            return $user->hasRole('admin');
        }

        return $user->hasAnyRole(['admin', 'broker']);
    }

    public function transition(User $user, DocumentRequest $request): bool
    {
        return $user->hasAnyRole(['admin', 'broker'])
            && $this->sameOrg($user, $request);
    }

    public function resendInvitation(User $user, DocumentRequest $request): bool
    {
        return $this->transition($user, $request);
    }

    public function sendReminder(User $user, DocumentRequest $request): bool
    {
        return $this->transition($user, $request);
    }

    public function requestAdditionalDocument(User $user, DocumentRequest $request): bool
    {
        return $this->sameOrg($user, $request)
            && $user->hasAnyRole(['admin', 'broker', 'operations']);
    }

    public function delete(User $user, DocumentRequest $request): bool
    {
        return $user->hasRole('admin') && $this->sameOrg($user, $request);
    }

    public function restore(User $user, DocumentRequest $request): bool
    {
        return $this->sameOrg($user, $request)
            && $user->can(AppPermission::RecycleBinView->value);
    }

    private function sameOrg(User $user, DocumentRequest $request): bool
    {
        if ((int) $user->organization_id === (int) $request->organization_id) {
            return true;
        }

        return $this->platformImpersonationMatches($user, $request);
    }

    private function platformImpersonationMatches(User $user, DocumentRequest $request): bool
    {
        if (! $user->isPlatformOperator() || ! $user->can(AppPermission::PlatformTenantsImpersonate->value)) {
            return false;
        }

        $actingOrg = app(TenantContext::class)->organizationId();
        if ($actingOrg === null) {
            return false;
        }

        return (int) $actingOrg === (int) $request->organization_id;
    }

    private function platformOperatorMayUseTenantContext(User $user): bool
    {
        if (! $user->isPlatformOperator() || ! $user->can(AppPermission::PlatformTenantsImpersonate->value)) {
            return false;
        }

        return app(TenantContext::class)->organizationId() !== null;
    }
}
