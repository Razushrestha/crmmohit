<?php

namespace App\Actions\Auth;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\OtpChannel;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use App\Services\Otp\OtpService;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;

class VerifyOtpAction
{
    public function __construct(
        private readonly OtpService $otpService,
        private readonly AuditLogger $auditLogger,
        private readonly Request $request,
    ) {}

    /**
     * @return array{user: User, token: string}
     */
    public function execute(string $identifier, string $code, ?OtpChannel $channel): array
    {
        $result = $this->otpService->verify($identifier, $code, $channel);

        if (! $result->ok) {
            $this->auditLogger->log(
                action: AuditAction::AuthOtpFailed,
                actor: null,
                actorType: ActorType::Anonymous,
                entityType: 'otp',
                entityId: $identifier,
                metadata: [
                    'reason' => $result->reason,
                    'attempts_remaining' => $result->attemptsRemaining,
                ],
            );

            throw new AuthenticationException('otp_verification_failed:'.($result->reason ?? 'unknown'));
        }

        $user = User::withoutGlobalScope('organization')
            ->with('roles')
            ->findOrFail($result->userId);

        if ($channel === OtpChannel::Email) {
            $user->email_verified_at = now();
        } elseif ($channel === OtpChannel::Sms) {
            $user->phone_verified_at = now();
        }

        $user->last_login_at = now();
        $user->last_login_ip = $this->request->ip();
        $user->save();

        $abilities = $this->abilitiesFor($user);
        $tokenResult = $user->createToken(
            $user->isInternal() ? 'internal-session' : 'external-session',
            $abilities,
        );

        $this->auditLogger->log(
            action: AuditAction::AuthOtpVerified,
            actor: $user,
            actorType: ActorType::User,
            entityType: 'user',
            entityId: $user->id,
            metadata: [
                'channel' => $channel?->value,
                'method' => 'otp',
            ],
            organizationId: $user->organization_id,
        );

        return [
            'user' => $user,
            'token' => $tokenResult->plainTextToken,
        ];
    }

    private function abilitiesFor(User $user): array
    {
        $role = $user->getRoleNames()->first();

        return $role !== null ? ['role:'.$role] : ['*'];
    }
}
