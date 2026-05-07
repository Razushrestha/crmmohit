<?php

namespace App\Actions\Auth;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\OtpChannel;
use App\Services\Audit\AuditLogger;
use App\Services\Otp\OtpRequestResult;
use App\Services\Otp\OtpService;

class RequestOtpAction
{
    public function __construct(
        private readonly OtpService $otpService,
        private readonly AuditLogger $auditLogger,
    ) {}

    public function execute(string $identifier, OtpChannel $channel): OtpRequestResult
    {
        $result = $this->otpService->request($identifier, $channel);

        $action = match (true) {
            $result->ok => AuditAction::AuthOtpRequested,
            $result->reason === 'throttled' => AuditAction::AuthOtpThrottled,
            default => AuditAction::AuthOtpFailed,
        };

        $this->auditLogger->log(
            action: $action,
            actor: null,
            actorType: ActorType::Anonymous,
            entityType: 'otp',
            entityId: $identifier,
            metadata: [
                'channel' => $channel->value,
                'reason' => $result->reason,
            ],
        );

        return $result;
    }
}
