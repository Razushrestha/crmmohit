<?php

namespace App\Services\Portal;

use App\Models\Organization;
use App\Services\Portal\Messaging\SmsTransport;

/**
 * @deprecated Use {@see SmsTransport} directly. Kept for constructor injection in listeners/jobs.
 */
final class TwilioDirectSms
{
    public function __construct(
        private readonly SmsTransport $transport,
    ) {}

    public function isConfigured(): bool
    {
        return $this->transport->isConfigured();
    }

    public function isConfiguredFor(?Organization $organization): bool
    {
        return $this->transport->isConfiguredFor($organization);
    }

    public function send(string $e164, string $body, ?Organization $organization = null): void
    {
        $this->transport->send($e164, $body, $organization);
    }
}
