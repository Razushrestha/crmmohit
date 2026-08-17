<?php

namespace App\Actions\Auth;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserAccountStatus;
use App\Domain\Enums\UserType;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;

final class AcceptTenantAdminInvitationAction
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly Request $request,
    ) {}

    /**
     * @return array{user: User, token: string}
     */
    public function execute(string $plainToken, string $password): array
    {
        $hash = hash('sha256', $plainToken);

        $user = User::withoutGlobalScope('organization')
            ->where('invitation_token_hash', $hash)
            ->where('user_type', UserType::Internal->value)
            ->where('is_platform', false)
            ->first();

        if ($user === null || $user->account_status !== UserAccountStatus::Invited) {
            throw new AuthenticationException('Invalid or expired invitation.');
        }

        if ($user->invitation_expires_at !== null && $user->invitation_expires_at->isPast()) {
            throw new AuthenticationException('This invitation has expired.');
        }

        $before = [
            'account_status' => $user->account_status?->value,
            'had_password' => $user->password !== null,
        ];

        $user->forceFill([
            'password' => $password,
            'account_status' => UserAccountStatus::Active,
            'invitation_token_hash' => null,
            'invitation_expires_at' => null,
        ])->save();

        $abilities = $this->abilitiesFor($user->fresh() ?? $user);
        $tokenResult = $user->createToken('internal-session', $abilities);

        $user->forceFill([
            'last_login_at' => now(),
            'last_login_ip' => $this->request->ip(),
        ])->save();

        $this->auditLogger->log(
            action: AuditAction::UserPasswordChanged,
            actor: $user,
            actorType: ActorType::User,
            entityType: User::class,
            entityId: (string) $user->uuid,
            beforeState: $before,
            afterState: [
                'account_status' => UserAccountStatus::Active->value,
                'via' => 'tenant_admin_invitation',
            ],
            metadata: ['method' => 'invitation_accept'],
            organizationId: $user->organization_id,
        );

        return [
            'user' => $user->fresh() ?? $user,
            'token' => $tokenResult->plainTextToken,
        ];
    }

    private function abilitiesFor(User $user): array
    {
        $role = $user->getRoleNames()->first();

        return $role !== null ? ['role:'.$role] : ['*'];
    }
}
