<?php

namespace App\Domain\Requests\States;

class InProgress extends RequestState
{
    public static string $name = 'in_progress';

    public function label(): string
    {
        return 'In progress';
    }

    public function color(): string
    {
        return 'amber';
    }
}
