<?php

namespace App\Services\Portal;

use Illuminate\Contracts\Config\Repository as ConfigRepository;
use Illuminate\Support\Facades\Log;
use Throwable;
use Twilio\Rest\Client as TwilioClient;

final class TwilioDirectCall
{
    public function __construct(
        private readonly ConfigRepository $config,
    ) {}

    public function isConfigured(): bool
    {
        $sid = (string) $this->config->get('smartdocs.twilio.sid', '');
        $token = (string) $this->config->get('smartdocs.twilio.token', '');
        $from = (string) $this->config->get('smartdocs.twilio.from', '');

        return $sid !== '' && $token !== '' && $from !== '';
    }

    public function place(string $to, string $clientName): bool
    {
        if (! $this->isConfigured()) {
            return false;
        }

        try {
            $safeClientName = htmlspecialchars(
                trim($clientName),
                ENT_QUOTES | ENT_XML1,
                'UTF-8',
            );
            if ($safeClientName === '') {
                $safeClientName = 'the applicant';
            }

            $client = new TwilioClient(
                (string) $this->config->get('smartdocs.twilio.sid'),
                (string) $this->config->get('smartdocs.twilio.token'),
            );
            $client->calls->create($to, (string) $this->config->get('smartdocs.twilio.from'), [
                'twiml' => '<Response><Say voice="alice">Connecting your SmartDocs broker call to '.$safeClientName.'.</Say></Response>',
            ]);

            return true;
        } catch (Throwable $e) {
            Log::error('portal.call.place_failed', [
                'to' => $to,
                'exception' => $e->getMessage(),
            ]);

            return false;
        }
    }
}
