<?php

namespace App\Domain\Requests\States;

class Expired extends RequestState
{
    public static string $name = 'expired';

    public function label(): string
    {
        return 'Expired';
    }

    public function color(): string
    {
        return 'zinc';
    }

    public function isTerminal(): bool
    {
        return true;
    }
}
