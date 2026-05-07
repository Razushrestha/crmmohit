<?php

namespace App\Domain\Requests\States;

class Completed extends RequestState
{
    public static string $name = 'completed';

    public function label(): string
    {
        return 'Completed';
    }

    public function color(): string
    {
        return 'emerald';
    }

    public function isTerminal(): bool
    {
        return true;
    }
}
