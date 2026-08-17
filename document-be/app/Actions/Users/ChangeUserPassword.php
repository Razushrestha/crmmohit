<?php

namespace App\Actions\Users;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * Re-authenticates with the current password, then sets a new password hash.
 * Never writes plaintext passwords to the audit log.
 */
class ChangeUserPassword
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function execute(User $user, string $currentPassword, string $newPassword): User
    {
        $hash = $user->getAuthPassword();
        if (! is_string($hash) || $hash === '' || ! Hash::check($currentPassword, $hash)) {
            throw ValidationException::withMessages([
                'current_password' => [__('The current password is incorrect.')],
            ]);
        }

        return DB::transaction(function () use ($user, $newPassword): User {
            $user->password = $newPassword;
            $user->save();

            $this->auditLogger->log(
                action: AuditAction::UserPasswordChanged,
                actor: $user,
                actorType: ActorType::User,
                entityType: User::class,
                entityId: $user->id,
                beforeState: null,
                afterState: null,
                metadata: ['context' => 'self_service'],
                organizationId: $user->organization_id,
            );

            return $user->fresh();
        });
    }
}
