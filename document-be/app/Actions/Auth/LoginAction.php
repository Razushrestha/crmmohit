<?php

namespace App\Actions\Auth;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserType;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Contracts\Hashing\Hasher;
use Illuminate\Http\Request;

class LoginAction
{
    public function __construct(
        private readonly Hasher $hasher,
        private readonly AuditLogger $auditLogger,
        private readonly Request $request,
    ) {}

    /**
     * @return array{user: User, token: string}
     */
    public function execute(string $email, string $password): array
    {
        $user = $this->resolveInternalUserByPassword($email, $password);

        if ($user === null) {
            $this->auditLogger->log(
                action: AuditAction::AuthLoginFailed,
                actor: null,
                actorType: ActorType::Anonymous,
                entityType: 'user',
                entityId: null,
                metadata: ['email' => $email],
            );

            throw new AuthenticationException('Incorrect email or password.');
        }

        $abilities = $this->abilitiesFor($user);
        $tokenResult = $user->createToken('internal-session', $abilities);

        $user->forceFill([
            'last_login_at' => now(),
            'last_login_ip' => $this->request->ip(),
        ])->save();

        $this->auditLogger->log(
            action: AuditAction::AuthLoginSucceeded,
            actor: $user,
            actorType: ActorType::User,
            entityType: 'user',
            entityId: $user->id,
            metadata: ['method' => 'password'],
            organizationId: $user->organization_id,
        );

        return [
            'user' => $user,
            'token' => $tokenResult->plainTextToken,
        ];
    }

    /**
     * Users are unique per (organization_id, email), so the same email may exist
     * more than once. Password auth must verify against every internal candidate row.
     */
    private function resolveInternalUserByPassword(string $email, string $password): ?User
    {
        $normalizedEmail = strtolower(trim($email));

        $candidates = User::withoutGlobalScope('organization')
            ->whereRaw('LOWER(users.email) = ?', [$normalizedEmail])
            ->where('user_type', UserType::Internal->value)
            ->whereNotNull('password')
            ->get();

        foreach ($candidates as $candidate) {
            $hash = $candidate->getRawOriginal('password');
            if (is_string($hash) && $hash !== '' && $this->hasher->check($password, $hash)) {
                return $candidate;
            }

            // Align with SessionGuard / getAuthPassword() in case driver-specific raw reads differ.
            try {
                $viaAuth = $candidate->getAuthPassword();
                if (is_string($viaAuth) && $viaAuth !== '' && $this->hasher->check($password, $viaAuth)) {
                    return $candidate;
                }
            } catch (\Throwable) {
                // Invalid model state; try next candidate.
            }
        }

        return null;
    }

    private function abilitiesFor(User $user): array
    {
        $role = $user->getRoleNames()->first();

        return $role !== null ? ['role:'.$role] : ['*'];
    }
}
