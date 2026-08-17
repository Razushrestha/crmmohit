<?php

namespace App\Services\Otp\Storage;

class ArrayOtpStore implements OtpStore
{
    /**
     * @var array<string, array{value: string, expires_at: ?float}>
     */
    private array $entries = [];

    public function put(string $key, string $value, int $ttlSeconds): void
    {
        $this->entries[$key] = [
            'value' => $value,
            'expires_at' => $this->now() + $ttlSeconds,
        ];
    }

    public function get(string $key): ?string
    {
        if (! isset($this->entries[$key])) {
            return null;
        }

        $entry = $this->entries[$key];

        if ($entry['expires_at'] !== null && $entry['expires_at'] <= $this->now()) {
            unset($this->entries[$key]);

            return null;
        }

        return $entry['value'];
    }

    public function delete(string $key): void
    {
        unset($this->entries[$key]);
    }

    public function increment(string $key, int $ttlSecondsIfCreated): int
    {
        $current = $this->get($key);

        if ($current === null) {
            $this->entries[$key] = [
                'value' => '1',
                'expires_at' => $this->now() + $ttlSecondsIfCreated,
            ];

            return 1;
        }

        $new = ((int) $current) + 1;
        $this->entries[$key]['value'] = (string) $new;

        return $new;
    }

    public function ttl(string $key): int
    {
        if (! isset($this->entries[$key])) {
            return 0;
        }

        $expiresAt = $this->entries[$key]['expires_at'];

        if ($expiresAt === null) {
            return 0;
        }

        return max((int) ceil($expiresAt - $this->now()), 0);
    }

    public function flush(): void
    {
        $this->entries = [];
    }

    private function now(): float
    {
        return microtime(true);
    }
}
