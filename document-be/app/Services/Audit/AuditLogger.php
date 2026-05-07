<?php

namespace App\Services\Audit;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\AuditLog;
use App\Models\User;
use App\Support\Tenancy\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class AuditLogger
{
    public function __construct(
        private readonly TenantContext $tenantContext,
        private readonly Request $request,
    ) {}

    public function log(
        AuditAction $action,
        ?User $actor = null,
        ActorType $actorType = ActorType::User,
        ?string $entityType = null,
        string|int|null $entityId = null,
        ?array $beforeState = null,
        ?array $afterState = null,
        ?array $metadata = null,
        ?int $organizationId = null,
    ): AuditLog {
        try {
            $orgId = $organizationId
                ?? $actor?->organization_id
                ?? $this->tenantContext->organizationId();

            return AuditLog::create([
                'uuid' => (string) Str::uuid(),
                'organization_id' => $orgId,
                'actor_user_id' => $actor?->id,
                'actor_type' => $actorType->value,
                'actor_role' => $actor?->getRoleNames()->first(),
                'action' => $action->value,
                'entity_type' => $entityType,
                'entity_id' => $entityId !== null ? (string) $entityId : null,
                'before_state' => $beforeState,
                'after_state' => $afterState,
                'metadata' => $metadata,
                'ip_address' => $this->request->ip(),
                'user_agent' => Str::limit((string) $this->request->userAgent(), 500, ''),
            ]);
        } catch (Throwable $e) {
            Log::error('audit_log.write_failed', [
                'action' => $action->value,
                'exception' => $e->getMessage(),
            ]);

            throw $e;
        }
    }
}
