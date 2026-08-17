<?php

namespace App\Services\Portal\Messaging;

use App\Models\Organization;
use Illuminate\Contracts\Config\Repository;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Portal / platform one-way SMS (applicants, invitations, org-less OTP) using any configured driver.
 */
final class SmsTransport
{
    public function __construct(
        private readonly MessagingConfigResolver $resolver,
        private readonly SmsMessageSender $sender,
        private readonly Repository $config,
    ) {}

    public function isConfiguredFor(?Organization $organization): bool
    {
        return $this->resolver->resolve($organization, $this->config) !== null;
    }

    public function isConfigured(): bool
    {
        return $this->isConfiguredFor(null);
    }

    public function send(string $e164, string $body, ?Organization $organization = null): void
    {
        $pkg = $this->resolver->resolve($organization, $this->config);
        if ($pkg === null) {
            return;
        }

        try {
            $this->sender->send($pkg, $e164, $body);
        } catch (Throwable $e) {
            Log::error('portal.sms.send_failed', [
                'to' => $e164,
                'driver' => $pkg['driver']->value,
                'organization_id' => $organization?->id,
                'exception' => $e->getMessage(),
            ]);
        }
    }
}
