<?php

namespace App\Actions\Platform;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\Organization;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use RuntimeException;

final class DeletePlatformOrganizationAction
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    public function execute(User $actor, Organization $organization): void
    {
        if ($organization->users()->count() > 0) {
            throw new RuntimeException('organization_has_users');
        }

        $before = $organization->only(['name', 'slug', 'timezone', 'retention_profile']);
        $uuid = (string) $organization->uuid;
        $orgId = (int) $organization->id;

        $organization->delete();

        $this->auditLogger->log(
            AuditAction::OrganizationSoftDeleted,
            $actor,
            ActorType::User,
            'organization',
            $uuid,
            $before,
            null,
            null,
            $orgId,
        );
    }
}
