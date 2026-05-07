<?php

namespace App\Domain\Enums;

enum OtpChannel: string
{
    case Email = 'email';
    case Sms = 'sms';
}
