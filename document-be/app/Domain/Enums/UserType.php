<?php

namespace App\Domain\Enums;

enum UserType: string
{
    case Internal = 'internal';
    case External = 'external';
}
