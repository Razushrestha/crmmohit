<?php

namespace App\Domain\Requests\Transitions;

use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\InProgress;

class MarkInProgress extends RequestTransition
{
    protected function mutate(): void
    {
        if ($this->request->state instanceof Completed) {
            // Re-opening a completed request (e.g. additional docs needed).
            $this->request->completed_at = null;
        }

        $this->request->state = new InProgress($this->request);
        $this->request->save();
    }
}
