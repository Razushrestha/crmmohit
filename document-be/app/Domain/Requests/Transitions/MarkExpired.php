<?php

namespace App\Domain\Requests\Transitions;

use App\Domain\Requests\States\Expired;

class MarkExpired extends RequestTransition
{
    protected function mutate(): void
    {
        $this->request->expired_at = now();
        $this->request->state = new Expired($this->request);
        $this->request->save();
    }
}
