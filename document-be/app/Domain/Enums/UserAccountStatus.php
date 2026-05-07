<?php

namespace App\Domain\Enums;

enum UserAccountStatus: string
{
    case Active = 'active';
    case Invited = 'invited';
}
