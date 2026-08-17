<?php

namespace App\Services\Otp\Storage;

use Illuminate\Contracts\Redis\Factory as RedisFactory;

class RedisOtpStore implements OtpStore
{
    public function __construct(
        private readonly RedisFactory $redis,
    ) {}

    public function put(string $key, string $value, int $ttlSeconds): void
    {
        $this->connection()->setex($key, $ttlSeconds, $value);
    }

    public function get(string $key): ?string
    {
        $value = $this->connection()->get($key);

        return $value === false || $value === null ? null : (string) $value;
    }

    public function delete(string $key): void
    {
        $this->connection()->del($key);
    }

    public function increment(string $key, int $ttlSecondsIfCreated): int
    {
        $connection = $this->connection();
        $new = (int) $connection->incr($key);

        if ($new === 1) {
            $connection->expire($key, $ttlSecondsIfCreated);
        }

        return $new;
    }

    public function ttl(string $key): int
    {
        return max((int) $this->connection()->ttl($key), 0);
    }

    private function connection()
    {
        return $this->redis->connection('default');
    }
}
