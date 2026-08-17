<?php

namespace App\Actions\Platform;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use RuntimeException;

final class DeletePlatformOperatorUserAction
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    public function execute(User $actor, User $platformUser): void
    {
        if (! $platformUser->isPlatformOperator()) {
            throw new RuntimeException('not_platform_user');
        }
        if ($actor->is($platformUser)) {
            throw new RuntimeException('cannot_delete_self');
        }

        $before = [
            'name' => $platformUser->name,
            'email' => $platformUser->email,
            'roles' => $platformUser->getRoleNames()->values()->all(),
        ];
        $uuid = (string) $platformUser->uuid;

        $platformUser->delete();

        $this->auditLogger->log(
            AuditAction::PlatformUserDeleted,
            $actor,
            ActorType::User,
            'user',
            $uuid,
            $before,
            null,
            null,
        );
    }
}
