<?php

namespace App\Actions\Platform;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserRole;
use App\Domain\Enums\UserType;
use App\Models\User;
use App\Services\Audit\AuditLogger;

final class CreatePlatformOperatorUserAction
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * @param  array{name: string, email: string, password: string, role: string}  $data
     */
    public function execute(User $actor, array $data): User
    {
        $user = new User;
        $user->name = (string) $data['name'];
        $user->email = (string) $data['email'];
        $user->password = (string) $data['password'];
        $user->user_type = UserType::Internal;
        $user->organization_id = null;
        $user->is_platform = true;
        $user->save();

        $role = UserRole::from($data['role'])->value;
        $user->assignRole($role);

        $this->auditLogger->log(
            AuditAction::PlatformUserCreated,
            $actor,
            ActorType::User,
            'user',
            (string) $user->uuid,
            null,
            [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $role,
            ],
            null,
        );

        return $user->fresh(['organization', 'roles']) ?? $user;
    }
}
