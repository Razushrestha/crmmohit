<?php

namespace Tests\Support;

use App\Domain\Enums\OtpChannel;
use App\Models\User;
use App\Services\Otp\OtpDispatcher;
use App\Services\Portal\Messaging\SmsTransport;

class RecordingOtpDispatcher extends OtpDispatcher
{
    /**
     * @var array<int, array{user_id: int, channel: string, code: string}>
     */
    public array $sent = [];

    public function __construct(SmsTransport $sms)
    {
        parent::__construct($sms);
    }

    public function send(User $user, OtpChannel $channel, string $code): void
    {
        $this->sent[] = [
            'user_id' => $user->id,
            'channel' => $channel->value,
            'code' => $code,
        ];
    }

    public function lastCodeFor(int $userId): ?string
    {
        foreach (array_reverse($this->sent) as $entry) {
            if ($entry['user_id'] === $userId) {
                return $entry['code'];
            }
        }

        return null;
    }
}
