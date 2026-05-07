<?php

namespace App\Services\Otp;

final class OtpVerifyResult
{
    public function __construct(
        public readonly bool $ok,
        public readonly ?int $userId = null,
        public readonly ?int $attemptsRemaining = null,
        public readonly ?string $reason = null,
    ) {}

    public static function success(int $userId): self
    {
        return new self(true, $userId);
    }

    public static function failure(string $reason, ?int $attemptsRemaining = null): self
    {
        return new self(false, null, $attemptsRemaining, $reason);
    }
}
