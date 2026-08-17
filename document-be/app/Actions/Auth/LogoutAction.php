<?php

namespace App\Actions\Auth;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Contracts\Auth\Factory as AuthFactory;
use Illuminate\Database\Eloquent\Model;

class LogoutAction
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly AuthFactory $auth,
    ) {}

    public function execute(User $user): void
    {
        $token = $user->currentAccessToken();

        if ($token instanceof Model) {
            $token->delete();
        }

        // Drop the now-revoked user from the in-memory guard caches so that any
        // subsequent request using the same container (queued listeners, tests,
        // sync dispatches) cannot re-read stale auth state.
        $this->forgetGuards();

        $this->auditLogger->log(
            action: AuditAction::AuthLogout,
            actor: $user,
            actorType: ActorType::User,
            entityType: 'user',
            entityId: $user->id,
            organizationId: $user->organization_id,
        );
    }

    private function forgetGuards(): void
    {
        foreach (['sanctum', 'web'] as $guard) {
            try {
                $instance = $this->auth->guard($guard);
            } catch (\Throwable) {
                continue;
            }

            if (method_exists($instance, 'forgetUser')) {
                $instance->forgetUser();
            }

            if (method_exists($instance, 'logout')) {
                try {
                    $instance->logout();
                } catch (\Throwable) {
                    // Some guards (e.g. RequestGuard) don't support logout() — safe to ignore.
                }
            }
        }
    }
}
