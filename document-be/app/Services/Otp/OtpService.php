<?php

namespace App\Services\Otp;

use App\Domain\Enums\OtpChannel;
use App\Models\User;
use App\Services\Otp\Storage\OtpStore;
use Illuminate\Contracts\Config\Repository as ConfigRepository;
use Illuminate\Contracts\Hashing\Hasher;

class OtpService
{
    public function __construct(
        private readonly Hasher $hasher,
        private readonly OtpDispatcher $dispatcher,
        private readonly ConfigRepository $config,
        private readonly OtpStore $store,
    ) {}

    public function request(string $identifier, OtpChannel $channel): OtpRequestResult
    {
        $identifier = $this->normalizeIdentifier($identifier, $channel);
        $user = $this->resolveUser($identifier, $channel);

        if ($user === null) {
            return OtpRequestResult::invalid('identifier_not_recognized');
        }

        $windowSeconds = (int) $this->config->get('smartdocs.otp.rate_limit.window_seconds');
        $maxRequests = (int) $this->config->get('smartdocs.otp.rate_limit.max_requests');

        $rateKey = $this->rateKey($identifier);
        $currentCount = (int) ($this->store->get($rateKey) ?? 0);

        if ($currentCount >= $maxRequests) {
            return OtpRequestResult::throttled(max($this->store->ttl($rateKey), 0));
        }

        $code = $this->generateCode();
        $expirySeconds = (int) $this->config->get('smartdocs.otp.expiry_seconds');

        $payload = json_encode([
            'hash' => $this->hasher->make($code),
            'user_id' => $user->id,
            'channel' => $channel->value,
            'identifier' => $identifier,
        ], JSON_THROW_ON_ERROR);

        $this->store->put($this->codeKey($identifier), $payload, $expirySeconds);
        $this->store->delete($this->attemptsKey($identifier));
        $this->store->increment($rateKey, $windowSeconds);

        $this->dispatcher->send($user, $channel, $code);

        return OtpRequestResult::success($expirySeconds);
    }

    public function verify(string $identifier, string $code, ?OtpChannel $channel = null): OtpVerifyResult
    {
        $identifier = $channel !== null
            ? $this->normalizeIdentifier($identifier, $channel)
            : $this->normalizeEmailOrPhone($identifier);

        $codeKey = $this->codeKey($identifier);
        $attemptsKey = $this->attemptsKey($identifier);

        $raw = $this->store->get($codeKey);

        if ($raw === null) {
            return OtpVerifyResult::failure('code_expired_or_missing');
        }

        $data = json_decode($raw, true, flags: JSON_THROW_ON_ERROR);
        $maxAttempts = (int) $this->config->get('smartdocs.otp.max_attempts');
        $attempts = (int) ($this->store->get($attemptsKey) ?? 0);

        if ($attempts >= $maxAttempts) {
            $this->store->delete($codeKey);
            $this->store->delete($attemptsKey);

            return OtpVerifyResult::failure('max_attempts_exceeded');
        }

        if (! $this->hasher->check($code, $data['hash'])) {
            $expirySeconds = (int) $this->config->get('smartdocs.otp.expiry_seconds');
            $this->store->increment($attemptsKey, $expirySeconds);

            $remaining = max($maxAttempts - ($attempts + 1), 0);

            return OtpVerifyResult::failure('invalid_code', $remaining);
        }

        $this->store->delete($codeKey);
        $this->store->delete($attemptsKey);

        return OtpVerifyResult::success((int) $data['user_id']);
    }

    private function resolveUser(string $identifier, OtpChannel $channel): ?User
    {
        $query = User::withoutGlobalScope('organization');

        return match ($channel) {
            OtpChannel::Email => $query->where('email', $identifier)->first(),
            OtpChannel::Sms => $query->where('phone', $identifier)->first(),
        };
    }

    private function normalizeIdentifier(string $identifier, OtpChannel $channel): string
    {
        return match ($channel) {
            OtpChannel::Email => strtolower(trim($identifier)),
            OtpChannel::Sms => preg_replace('/[^\d+]/', '', $identifier) ?? $identifier,
        };
    }

    private function normalizeEmailOrPhone(string $identifier): string
    {
        $trimmed = trim($identifier);

        return str_contains($trimmed, '@')
            ? strtolower($trimmed)
            : (preg_replace('/[^\d+]/', '', $trimmed) ?? $trimmed);
    }

    private function generateCode(): string
    {
        $length = (int) $this->config->get('smartdocs.otp.code_length');
        $max = (int) str_repeat('9', $length);

        return str_pad((string) random_int(0, $max), $length, '0', STR_PAD_LEFT);
    }

    private function codeKey(string $identifier): string
    {
        return "otp:code:{$identifier}";
    }

    private function attemptsKey(string $identifier): string
    {
        return "otp:attempts:{$identifier}";
    }

    private function rateKey(string $identifier): string
    {
        return "otp:rate:{$identifier}";
    }
}
