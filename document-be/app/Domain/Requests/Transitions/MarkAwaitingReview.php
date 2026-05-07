<?php

namespace App\Domain\Requests\Transitions;

use App\Domain\Requests\States\AwaitingReview;

final class MarkAwaitingReview extends RequestTransition
{
    protected function mutate(): void
    {
        $this->request->state = new AwaitingReview($this->request);
        $this->request->save();
    }
}
