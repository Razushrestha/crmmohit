<?php

namespace App\Domain\Requests\States;

class Viewed extends RequestState
{
    public static string $name = 'viewed';

    public function label(): string
    {
        return 'Viewed';
    }

    public function color(): string
    {
        return 'indigo';
    }
}
