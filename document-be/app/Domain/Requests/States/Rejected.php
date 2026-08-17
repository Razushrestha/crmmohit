<?php

namespace App\Domain\Requests\States;

class Rejected extends RequestState
{
    public static string $name = 'rejected';

    public function label(): string
    {
        return 'Rejected';
    }

    public function color(): string
    {
        return 'rose';
    }
}
