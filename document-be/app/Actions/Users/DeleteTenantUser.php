<?php

namespace App\Actions\Users;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use RuntimeException;

class DeleteTenantUser
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function execute(User $actor, User $subject): void
    {
        if ($actor->id === $subject->id) {
            throw new RuntimeException('cannot_delete_self');
        }

        $before = [
            'name' => $subject->name,
            'email' => $subject->email,
            'phone' => $subject->phone,
            'roles' => $subject->getRoleNames()->values()->all(),
        ];
        $subject->delete();

        $this->auditLogger->log(
            action: AuditAction::UserUpdated,
            actor: $actor,
            actorType: ActorType::User,
            entityType: User::class,
            entityId: $subject->id,
            beforeState: $before,
            afterState: ['deleted' => true],
            metadata: ['context' => 'tenant_team'],
            organizationId: $actor->organization_id,
        );
    }
}
