<?php

namespace App\Domain\Requests\Transitions;

use App\Domain\Requests\States\Sent;
use App\Events\RequestSent;
use Illuminate\Support\Facades\DB;

use function Illuminate\Support\defer;

class MarkSent extends RequestTransition
{
    protected function mutate(): void
    {
        $this->request->sent_at = now();
        $this->request->state = new Sent($this->request);
        $this->request->save();

        $request = $this->request;
        // Defer the event to post-response: listeners may send mail / hit SMTP; that work
        // must not block the state transition or the follow-up `fresh()`/response round-trips
        // (avoids max_execution_time when QUEUE_CONNECTION=sync and mail is slow).
        DB::afterCommit(static function () use ($request): void {
            defer(static function () use ($request): void {
                RequestSent::dispatch($request);
            });
        });
    }
}
