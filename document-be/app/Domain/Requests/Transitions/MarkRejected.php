<?php

namespace App\Domain\Requests\Transitions;

use App\Domain\Requests\States\Rejected;
use App\Models\DocumentRequest;

class MarkRejected extends RequestTransition
{
    public function __construct(
        DocumentRequest $request,
        public readonly ?string $reason = null,
    ) {
        parent::__construct($request);
    }

    protected function mutate(): void
    {
        $this->request->state = new Rejected($this->request);
        $this->request->save();
    }

    protected function auditMetadata(): array
    {
        return ['reason' => $this->reason];
    }

    protected function workspaceNotificationMetadata(): array
    {
        return ['rejection_reason' => $this->reason];
    }
}
