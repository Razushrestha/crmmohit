<?php

namespace App\Contracts\VirusScan;

/**
 * Outcome of scanning a file at rest in R2.
 */
final readonly class VirusScanResult
{
    public const STATUS_CLEAN = 'clean';

    public const STATUS_INFECTED = 'infected';

    public const STATUS_ERROR = 'error';

    public function __construct(
        public string $status,
        public array $details = [],
    ) {}

    public function isInfected(): bool
    {
        return $this->status === self::STATUS_INFECTED;
    }
}
