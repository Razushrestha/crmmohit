<?php

namespace App\Services\Otp;

use App\Domain\Enums\OtpChannel;
use App\Models\User;
use App\Notifications\OtpCodeNotification;
use App\Services\Portal\Messaging\SmsTransport;
use Illuminate\Support\Facades\Log;

class OtpDispatcher
{
    public function __construct(
        private readonly SmsTransport $sms,
    ) {}

    public function send(User $user, OtpChannel $channel, string $code): void
    {
        match ($channel) {
            OtpChannel::Email => $this->sendEmail($user, $code),
            OtpChannel::Sms => $this->sendSms($user, $code),
        };
    }

    private function sendEmail(User $user, string $code): void
    {
        if (empty($user->email)) {
            Log::warning('otp.email.skipped_missing_email', ['user_id' => $user->id]);

            return;
        }

        $user->notify(new OtpCodeNotification($code));
    }

    private function sendSms(User $user, string $code): void
    {
        if (empty($user->phone)) {
            Log::warning('otp.sms.skipped_missing_phone', ['user_id' => $user->id]);

            return;
        }

        if (! $this->sms->isConfiguredFor(null)) {
            Log::info('otp.sms.not_configured_logging_only', [
                'user_id' => $user->id,
                'to' => $user->phone,
            ]);

            return;
        }

        $this->sms->send(
            (string) $user->phone,
            "Your SmartDocs verification code is {$code}. It expires in 10 minutes.",
            null
        );
    }
}
