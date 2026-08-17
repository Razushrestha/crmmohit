<?php

namespace App\Services\Portal;

use DateTimeInterface;

final readonly class PortalToken
{
    public function __construct(
        public string $token,
        public DateTimeInterface $expiresAt,
    ) {}

    public function toArray(): array
    {
        return [
            'token' => $this->token,
            'expires_at' => $this->expiresAt->format(DATE_ATOM),
        ];
    }
}
