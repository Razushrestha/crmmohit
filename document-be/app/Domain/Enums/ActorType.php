<?php

namespace App\Domain\Enums;

enum ActorType: string
{
    case User = 'user';
    case System = 'system';
    case Job = 'job';
    case Anonymous = 'anonymous';
    case Applicant = 'applicant';
}
