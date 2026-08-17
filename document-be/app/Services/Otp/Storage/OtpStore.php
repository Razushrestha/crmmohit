<?php

namespace App\Services\Otp\Storage;

interface OtpStore
{
    public function put(string $key, string $value, int $ttlSeconds): void;

    public function get(string $key): ?string;

    public function delete(string $key): void;

    /**
     * Increment and return the new value. TTL is preserved if key exists.
     */
    public function increment(string $key, int $ttlSecondsIfCreated): int;

    /**
     * Remaining TTL in seconds; returns 0 if key missing / no expiry.
     */
    public function ttl(string $key): int;
}
