<?php

namespace App\Domain\Requests\States;

class Draft extends RequestState
{
    public static string $name = 'draft';

    public function label(): string
    {
        return 'Draft';
    }

    public function color(): string
    {
        return 'slate';
    }
}
