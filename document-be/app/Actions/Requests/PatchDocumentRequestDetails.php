<?php

declare(strict_types=1);

namespace App\Actions\Requests;

use App\Actions\Action;
use App\Domain\Enums\AuditAction;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Carbon\CarbonImmutable;

/**
 * Updates editable request metadata after creation (currently {@see DocumentRequest::$due_at}).
 */
final class PatchDocumentRequestDetails extends Action
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function execute(User $actor, DocumentRequest $request, ?CarbonImmutable $dueAt): DocumentRequest
    {
        $before = ['due_at' => $request->due_at?->toIso8601String()];

        $request->forceFill(['due_at' => $dueAt])->save();

        $fresh = $request->fresh() ?? $request;

        $after = ['due_at' => $fresh->due_at?->toIso8601String()];

        $this->auditLogger->log(
            AuditAction::RequestUpdated,
            actor: $actor,
            entityType: DocumentRequest::class,
            entityId: $fresh->id,
            beforeState: $before,
            afterState: array_merge($after, ['request_uuid' => (string) $fresh->uuid]),
            metadata: ['change' => 'due_at', 'request_uuid' => (string) $fresh->uuid],
            organizationId: $fresh->organization_id,
        );

        return $fresh;
    }
}
