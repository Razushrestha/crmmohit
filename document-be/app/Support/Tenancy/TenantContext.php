<?php

namespace App\Support\Tenancy;

final class TenantContext
{
    private ?int $organizationId = null;

    public function organizationId(): ?int
    {
        return $this->organizationId;
    }

    public function setOrganizationId(?int $id): void
    {
        $this->organizationId = $id;
    }

    public function clear(): void
    {
        $this->organizationId = null;
    }
}
