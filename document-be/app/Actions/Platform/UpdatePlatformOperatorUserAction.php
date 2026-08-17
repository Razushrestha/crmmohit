<?php

namespace App\Actions\Platform;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserRole;
use App\Models\User;
use App\Services\Audit\AuditLogger;

final class UpdatePlatformOperatorUserAction
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(User $actor, User $platformUser, array $data): User
    {
        $before = [
            'name' => $platformUser->name,
            'email' => $platformUser->email,
            'roles' => $platformUser->getRoleNames()->values()->all(),
        ];

        if (array_key_exists('name', $data)) {
            $platformUser->name = (string) $data['name'];
        }
        if (array_key_exists('email', $data)) {
            $platformUser->email = (string) $data['email'];
        }
        if (array_key_exists('password', $data) && $data['password'] !== null && (string) $data['password'] !== '') {
            $platformUser->password = (string) $data['password'];
        }
        $platformUser->save();

        if (array_key_exists('role', $data) && is_string($data['role']) && $data['role'] !== '') {
            $role = UserRole::from($data['role'])->value;
            $platformUser->syncRoles([$role]);
        }
        $platformUser->load('roles');
        $platformUser->refresh();

        $after = [
            'name' => $platformUser->name,
            'email' => $platformUser->email,
            'roles' => $platformUser->getRoleNames()->values()->all(),
        ];

        $passwordChanged = array_key_exists('password', $data)
            && $data['password'] !== null
            && (string) $data['password'] !== '';
        if ($passwordChanged) {
            $after['password_changed'] = true;
        }

        if ($after !== $before || $passwordChanged) {
            $this->auditLogger->log(
                AuditAction::PlatformUserUpdated,
                $actor,
                ActorType::User,
                'user',
                (string) $platformUser->uuid,
                $before,
                $after,
                null,
            );
        }

        return $platformUser;
    }
}
