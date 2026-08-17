<?php

namespace App\Services\Otp;

final class OtpRequestResult
{
    public function __construct(
        public readonly bool $ok,
        public readonly int $expiresInSeconds = 0,
        public readonly int $retryAfterSeconds = 0,
        public readonly ?string $reason = null,
    ) {}

    public static function success(int $expiresInSeconds): self
    {
        return new self(true, $expiresInSeconds);
    }

    public static function throttled(int $retryAfter): self
    {
        return new self(false, 0, $retryAfter, 'throttled');
    }

    public static function invalid(string $reason): self
    {
        return new self(false, 0, 0, $reason);
    }
}
