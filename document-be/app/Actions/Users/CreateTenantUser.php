<?php

namespace App\Actions\Users;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserType;
use App\Models\Organization;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

class CreateTenantUser
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    /**
     * @param  array{name:string,email:string,phone?:string|null,password:string,role:string}  $payload
     */
    public function execute(User $actor, array $payload): User
    {
        return DB::transaction(function () use ($actor, $payload): User {
            $organization = Organization::query()
                ->whereKey($actor->organization_id)
                ->lockForUpdate()
                ->first();
            $seatLimit = (int) ($organization?->team_member_limit ?? 0);
            if ($seatLimit > 0) {
                $currentMembers = User::query()
                    ->where('organization_id', $actor->organization_id)
                    ->where('is_platform', false)
                    ->where('user_type', UserType::Internal->value)
                    ->count();
                if ($currentMembers >= $seatLimit) {
                    throw new TeamMemberLimitReachedException(
                        limit: $seatLimit,
                        currentMembers: $currentMembers,
                    );
                }
            }

            $user = User::create([
                'organization_id' => $actor->organization_id,
                'is_platform' => false,
                'name' => $payload['name'],
                'email' => $payload['email'],
                'phone' => $payload['phone'] ?? null,
                'password' => $payload['password'],
                'user_type' => UserType::Internal,
            ]);
            $user->assignRole($payload['role']);

            $this->auditLogger->log(
                action: AuditAction::UserCreated,
                actor: $actor,
                actorType: ActorType::User,
                entityType: User::class,
                entityId: $user->id,
                beforeState: null,
                afterState: [
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'roles' => $user->getRoleNames()->values()->all(),
                ],
                metadata: ['context' => 'tenant_team'],
                organizationId: $actor->organization_id,
            );

            return $user->fresh() ?? $user;
        });
    }
}
