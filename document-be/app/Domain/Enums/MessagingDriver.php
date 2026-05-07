<?php

namespace App\Domain\Enums;

enum MessagingDriver: string
{
    case Twilio = 'twilio';
    case ClickSend = 'clicksend';
    case Telnyx = 'telnyx';
    case Plivo = 'plivo';
    case Vonage = 'vonage';
    case MessageBird = 'messagebird';
    case Sinch = 'sinch';

    public function label(): string
    {
        return match ($this) {
            self::Twilio => 'Twilio',
            self::ClickSend => 'ClickSend',
            self::Telnyx => 'Telnyx',
            self::Plivo => 'Plivo',
            self::Vonage => 'Vonage (Nexmo)',
            self::MessageBird => 'MessageBird (Bird)',
            self::Sinch => 'Sinch SMS',
        };
    }
}
