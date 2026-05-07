<?php

namespace App\Jobs;

use App\Domain\Requests\States\Archived;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\Draft;
use App\Domain\Requests\States\Expired;
use App\Domain\Requests\States\Rejected;
use App\Models\DocumentRequest;
use App\Services\Notifications\WorkspaceNotificationDispatcher;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

final class DispatchOverdueRequestNotifications implements ShouldQueue
{
    use Queueable;

    public function handle(WorkspaceNotificationDispatcher $dispatcher): void
    {
        $now = now();

        /** @var list<string> */
        $terminalStates = [
            Completed::$name,
            Rejected::$name,
            Expired::$name,
            Archived::$name,
            Draft::$name,
        ];

        DocumentRequest::query()
            ->whereNotNull('due_at')
            ->where('due_at', '<', $now)
            ->whereNotIn('state', $terminalStates)
            ->orderBy('id')
            ->chunkById(100, function ($requests) use ($dispatcher, $now): void {
                foreach ($requests as $request) {
                    $dedupeKey = 'sla_overdue:'.$request->uuid.':'.$now->toDateString();
                    $dispatcher->notifyRequestSlaOverdue($request, $dedupeKey);
                }
            });
    }
}
