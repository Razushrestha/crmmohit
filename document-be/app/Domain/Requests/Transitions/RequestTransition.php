<?php

namespace App\Domain\Requests\Transitions;

use App\Domain\Enums\AuditAction;
use App\Models\DocumentRequest;
use App\Services\Audit\AuditLogger;
use App\Services\Notifications\WorkspaceNotificationDispatcher;
use Illuminate\Support\Facades\DB;
use Spatie\ModelStates\Transition;

/**
 * Base for every Request state transition. Subclasses may override
 * {@see handle()} to stamp timestamp columns, then MUST call
 * {@see audit()} so the change is recorded for compliance.
 */
abstract class RequestTransition extends Transition
{
    public function __construct(protected DocumentRequest $request) {}

    public function handle(): DocumentRequest
    {
        $before = (string) $this->request->state;

        $this->mutate();

        $after = (string) $this->request->state;

        $this->audit($before, $after);

        return $this->request;
    }

    /** Subclasses touch timestamp columns and set the new state here. */
    abstract protected function mutate(): void;

    /** Optional extra metadata to include in the audit entry. */
    protected function auditMetadata(): array
    {
        return [];
    }

    /**
     * Optional metadata forwarded to workspace in-app notifications (not audit).
     *
     * @return array<string, mixed>
     */
    protected function workspaceNotificationMetadata(): array
    {
        return [];
    }

    protected function audit(string $before, string $after): void
    {
        /** @var AuditLogger $logger */
        $logger = app(AuditLogger::class);

        $logger->log(
            AuditAction::RequestStateChanged,
            actor: auth()->user(),
            entityType: DocumentRequest::class,
            entityId: $this->request->id,
            beforeState: [
                'state' => $before,
                'request_uuid' => (string) $this->request->uuid,
            ],
            afterState: [
                'state' => $after,
                'request_uuid' => (string) $this->request->uuid,
            ],
            metadata: array_merge(
                ['transition' => static::class],
                $this->auditMetadata(),
            ),
            organizationId: $this->request->organization_id,
        );

        $fresh = $this->request->fresh();
        if ($fresh === null) {
            return;
        }

        $metadata = $this->workspaceNotificationMetadata();
        DB::afterCommit(function () use ($fresh, $before, $after, $metadata): void {
            app(WorkspaceNotificationDispatcher::class)->onRequestStateTransition(
                $fresh,
                $before,
                $after,
                auth()->user(),
                $metadata,
            );
        });
    }
}
