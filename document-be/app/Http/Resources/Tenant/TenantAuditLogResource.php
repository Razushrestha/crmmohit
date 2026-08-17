<?php

namespace App\Http\Resources\Tenant;

use App\Domain\Enums\ActorType;
use App\Models\AuditLog;
use App\Services\Audit\AuditLogActorLabel;
use App\Services\Audit\AuditLogDescriptionBuilder;
use App\Services\Audit\AuditLogPresentationBuilder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin AuditLog
 */
class TenantAuditLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'action' => $this->action,
            'summary' => AuditLogDescriptionBuilder::render($this->resource),
            'presentation' => AuditLogPresentationBuilder::forLog($this->resource),
            'entity_type' => $this->entity_type,
            'entity_id' => $this->entity_id,
            'actor_type' => $this->actor_type instanceof ActorType
                ? $this->actor_type->value
                : $this->actor_type,
            'actor_label' => AuditLogActorLabel::forLog($this->resource),
            'actor_role' => $this->actor_role,
            'metadata' => $this->metadata,
            'before_state' => $this->before_state,
            'after_state' => $this->after_state,
            'ip_address' => $this->ip_address,
            'user_agent' => $this->user_agent,
            'created_at' => optional($this->created_at)->toIso8601String(),
            'actor' => $this->when(
                $this->relationLoaded('actor') && $this->actor,
                fn () => [
                    'id' => $this->actor?->uuid,
                    'name' => $this->actor?->name,
                    'email' => $this->actor?->email,
                ],
            ),
        ];
    }
}
