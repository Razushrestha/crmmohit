<?php

namespace App\Actions\Users;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

/**
 * Updates the authenticated tenant user's display name, phone, and optional
 * contact email for notification copies. Does not change sign-in email, roles, or org membership.
 */
class UpdateUserProfile
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function execute(
        User $user,
        string $name,
        ?string $phone,
        ?string $contactEmail,
        bool $notifyCopyToContact,
    ): User {
        return DB::transaction(function () use ($user, $name, $phone, $contactEmail, $notifyCopyToContact): User {
            $before = [
                'name' => $user->name,
                'phone' => $user->phone,
                'contact_email' => $user->contact_email,
                'notify_copy_to_contact' => $user->notify_copy_to_contact,
            ];

            $user->name = $name;
            $user->phone = $phone;
            $user->contact_email = $contactEmail;
            $user->notify_copy_to_contact = $notifyCopyToContact;
            $user->save();

            $this->auditLogger->log(
                action: AuditAction::UserUpdated,
                actor: $user,
                actorType: ActorType::User,
                entityType: User::class,
                entityId: $user->id,
                beforeState: $before,
                afterState: [
                    'name' => $user->name,
                    'phone' => $user->phone,
                    'contact_email' => $user->contact_email,
                    'notify_copy_to_contact' => $user->notify_copy_to_contact,
                ],
                metadata: ['context' => 'profile'],
                organizationId: $user->organization_id,
            );

            return $user->fresh();
        });
    }
}
