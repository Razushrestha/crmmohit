<?php

namespace App\Domain\Requests\Transitions;

use App\Domain\Requests\States\Viewed;

class MarkViewed extends RequestTransition
{
    protected function mutate(): void
    {
        $this->request->viewed_at = $this->request->viewed_at ?? now();
        $this->request->state = new Viewed($this->request);
        $this->request->save();
    }
}
