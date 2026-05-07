<?php

namespace App\Domain\Requests\Transitions;

use App\Domain\Requests\States\Completed;
use App\Events\RequestCompleted;
use App\Models\DocumentRequest;
use Illuminate\Support\Facades\DB;

class MarkCompleted extends RequestTransition
{
    protected function mutate(): void
    {
        $this->request->completed_at = now();
        $this->request->state = new Completed($this->request);
        $this->request->save();

        $requestId = $this->request->id;
        DB::afterCommit(function () use ($requestId): void {
            $request = DocumentRequest::query()->find($requestId);
            if ($request !== null) {
                RequestCompleted::dispatch($request);
            }
        });
    }
}
