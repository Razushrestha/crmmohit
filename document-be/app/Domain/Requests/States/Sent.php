<?php

namespace App\Domain\Requests\States;

class Sent extends RequestState
{
    public static string $name = 'sent';

    public function label(): string
    {
        return 'Sent';
    }

    public function color(): string
    {
        return 'blue';
    }
}
