<?php

namespace App\Services\Storage;

use DateTimeInterface;

/**
 * Value object returned to API callers after minting a presigned URL.
 *
 * Uses DateTimeInterface rather than a concrete Carbon class because
 * the app is configured to use CarbonImmutable by default (see
 * AppServiceProvider::boot) and we want either Carbon flavour to fit.
 */
final class PresignedUrlResult
{
    /**
     * @param  array<string, string>  $headers
     */
    public function __construct(
        public readonly string $url,
        public readonly string $method,
        public readonly array $headers,
        public readonly DateTimeInterface $expiresAt,
        public readonly string $storagePath,
    ) {}

    public function toArray(): array
    {
        // Cast so JSON encodes `{}` for an empty list. `[]` would be a JSON
        // array, which does not match clients that type `headers` as a string map.
        $headers = (object) $this->headers;

        return [
            'url' => $this->url,
            'method' => $this->method,
            'headers' => $headers,
            'expires_at' => $this->expiresAt->format(DateTimeInterface::ATOM),
            'storage_path' => $this->storagePath,
        ];
    }
}
