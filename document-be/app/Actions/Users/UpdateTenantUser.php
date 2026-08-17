<?php

namespace App\Actions\Users;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

class UpdateTenantUser
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    /**
     * @param  array<string,mixed>  $payload
     */
    public function execute(User $actor, User $subject, array $payload): User
    {
        return DB::transaction(function () use ($actor, $subject, $payload): User {
            $before = [
                'name' => $subject->name,
                'email' => $subject->email,
                'phone' => $subject->phone,
                'roles' => $subject->getRoleNames()->values()->all(),
            ];

            if (array_key_exists('name', $payload)) {
                $subject->name = (string) $payload['name'];
            }
            if (array_key_exists('email', $payload)) {
                $subject->email = (string) $payload['email'];
            }
            if (array_key_exists('phone', $payload)) {
                $subject->phone = $payload['phone'] !== null ? (string) $payload['phone'] : null;
            }
            if (! empty($payload['password'])) {
                $subject->password = (string) $payload['password'];
            }
            $subject->save();

            if (! empty($payload['role'])) {
                $subject->syncRoles([(string) $payload['role']]);
            }
            $subject->refresh();

            $after = [
                'name' => $subject->name,
                'email' => $subject->email,
                'phone' => $subject->phone,
                'roles' => $subject->getRoleNames()->values()->all(),
            ];
            if ($before !== $after) {
                $this->auditLogger->log(
                    action: AuditAction::UserUpdated,
                    actor: $actor,
                    actorType: ActorType::User,
                    entityType: User::class,
                    entityId: $subject->id,
                    beforeState: $before,
                    afterState: $after,
                    metadata: ['context' => 'tenant_team'],
                    organizationId: $actor->organization_id,
                );
            }

            return $subject;
        });
    }
}
