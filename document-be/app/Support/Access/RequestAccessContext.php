<?php

namespace App\Support\Access;

use App\Domain\Enums\AccessScope;

/**
 * Per-request view of who may see what tenant data.
 *
 * Set by {@see \App\Http\Middleware\SetRequestAccessContext} on authenticated
 * API requests. If never set, {@see \App\Support\Concerns\BelongsToOrganization}
 * falls back to legacy {@see \App\Support\Tenancy\TenantContext}-only rules (jobs / artisan).
 */
final class RequestAccessContext
{
    private ?AccessScope $scope = null;

    /**
     * @param  AccessScope|null  $scope  null = not yet resolved for this request
     */
    public function setScope(?AccessScope $scope): void
    {
        $this->scope = $scope;
    }

    public function isInitialized(): bool
    {
        return $this->scope !== null;
    }

    public function scope(): AccessScope
    {
        if ($this->scope === null) {
            throw new \RuntimeException('RequestAccessContext has not been initialized for this request.');
        }

        return $this->scope;
    }
}
