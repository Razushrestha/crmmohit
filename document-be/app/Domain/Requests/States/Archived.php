<?php

namespace App\Domain\Requests\States;

class Archived extends RequestState
{
    public static string $name = 'archived';

    public function label(): string
    {
        return 'Archived';
    }

    public function color(): string
    {
        return 'stone';
    }

    public function isTerminal(): bool
    {
        return true;
    }
}
