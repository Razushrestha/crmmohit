<?php

namespace App\Domain\Requests\States;

class AwaitingReview extends RequestState
{
    public static string $name = 'awaiting_review';

    public function label(): string
    {
        return 'Awaiting review';
    }

    public function color(): string
    {
        return 'violet';
    }
}
