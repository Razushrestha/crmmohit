<?php

namespace App\Services\Portal;

use App\Mail\PortalOtpMail;
use App\Models\DocumentRequest;
use Illuminate\Contracts\Config\Repository as ConfigRepository;
use Illuminate\Contracts\Hashing\Hasher;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class PortalApplicantOtpService
{
    public function __construct(
        private readonly Hasher $hasher,
        private readonly ConfigRepository $config,
        private readonly TwilioDirectSms $twilioDirectSms,
    ) {}

    private function cacheTtl(): int
    {
        return (int) $this->config->get('smartdocs.otp.expiry_seconds', 600);
    }

    private function codeKey(string $requestUuid): string
    {
        return "portal:otp:{$requestUuid}";
    }

    /**
     * @return string|null error code, or null on success
     */
    public function startOtp(
        DocumentRequest $request,
        string $channel,
        string $value,
    ): ?string {
        if ($request->portal_identity_verified_at !== null) {
            return 'already_verified';
        }

        if (! in_array($channel, ['email', 'sms'], true)) {
            return 'invalid_channel';
        }

        if ($channel === 'email') {
            $onFile = trim((string) $request->primary_applicant_email);
            if ($onFile === '') {
                return 'email_not_on_file';
            }
            $normalizedOnFile = $this->normalizeEmail($onFile);
            if ($value !== '' && $this->normalizeEmail($value) !== $normalizedOnFile) {
                return 'contact_not_on_file';
            }
            $identifier = $normalizedOnFile;
        } else {
            $onFile = trim((string) $request->primary_applicant_phone);
            if ($onFile === '') {
                return 'phone_not_on_file';
            }
            $normalizedOnFile = $this->normalizePhone($onFile);
            if ($value !== '' && $this->normalizePhone($value) !== $normalizedOnFile) {
                return 'contact_not_on_file';
            }
            $identifier = $onFile;
        }

        $code = $this->generateCode();
        $payload = json_encode([
            'hash' => $this->hasher->make($code),
            'channel' => $channel,
            'identifier' => $channel === 'email' ? $identifier : $this->normalizePhone($identifier),
        ], JSON_THROW_ON_ERROR);

        Cache::put($this->codeKey($request->uuid), $payload, $this->cacheTtl());

        if ($channel === 'email') {
            Mail::to($identifier)->send(new PortalOtpMail($code));
        } else {
            $request->loadMissing('organization');
            $this->sendSms($request, $this->normalizePhone($identifier), $code);
        }

        return null;
    }

    public function verifyOtp(DocumentRequest $request, string $code): bool
    {
        if ($request->portal_identity_verified_at !== null) {
            return true;
        }

        $raw = Cache::get($this->codeKey($request->uuid));
        if (! is_string($raw)) {
            return false;
        }

        $data = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        if (! is_array($data) || ! isset($data['hash'], $data['channel'], $data['identifier'])) {
            return false;
        }

        if (! $this->hasher->check($code, $data['hash'])) {
            return false;
        }

        Cache::delete($this->codeKey($request->uuid));

        $request->forceFill([
            'portal_identity_verified_at' => now(),
            'portal_verified_channel' => $data['channel'],
            'portal_verified_identifier' => (string) $data['identifier'],
        ])->save();

        return true;
    }

    public function normalizeEmail(string $value): string
    {
        return strtolower(trim($value));
    }

    public function normalizePhone(string $value): string
    {
        return preg_replace('/\D+/', '', $value) ?? '';
    }

    private function sendSms(DocumentRequest $request, string $digits, string $code): void
    {
        if (! $this->twilioDirectSms->isConfiguredFor($request->organization)) {
            Log::info('portal.otp.sms.log_only', ['to' => $digits]);

            return;
        }

        $to = str_starts_with($digits, '+') ? $digits : '+'.$digits;
        $body = "Your SmartDocs document portal code is {$code}. It expires in 10 minutes.";

        try {
            $this->twilioDirectSms->send($to, $body, $request->organization);
        } catch (Throwable $e) {
            Log::error('portal.otp.sms_failed', [
                'exception' => $e->getMessage(),
            ]);
        }
    }

    private function generateCode(): string
    {
        $length = (int) $this->config->get('smartdocs.otp.code_length', 6);
        $max = (int) str_repeat('9', $length);

        return str_pad((string) random_int(0, $max), $length, '0', STR_PAD_LEFT);
    }
}
