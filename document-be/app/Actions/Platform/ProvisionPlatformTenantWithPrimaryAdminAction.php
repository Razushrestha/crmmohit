<?php

namespace App\Actions\Platform;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\UserAccountStatus;
use App\Domain\Enums\UserRole;
use App\Domain\Enums\UserType;
use App\Mail\TenantPrimaryAdminInvitationMail;
use App\Mail\TenantPrimaryAdminWelcomeMail;
use App\Models\Organization;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * Platform-only: create a tenant organization plus its first internal admin user.
 */
final class ProvisionPlatformTenantWithPrimaryAdminAction
{
    public function __construct(
        private readonly CreatePlatformOrganizationAction $createOrganization,
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * @param  array<string, mixed>  $validated  Output of {@see StorePlatformOrganizationRequest::validated()}.
     * @return array{organization: Organization, primary_admin: User, invite_sent: bool, welcome_email_sent: bool}
     */
    public function execute(User $actor, array $validated): array
    {
        return DB::transaction(function () use ($actor, $validated): array {
            $organization = $this->createOrganization->execute($actor, $this->organizationPayload($validated));

            $email = strtolower(trim((string) $validated['primary_admin_email']));
            $name = trim((string) $validated['primary_admin_name']);
            $passwordRaw = $validated['primary_admin_password'] ?? null;
            $passwordPlain = is_string($passwordRaw) && $passwordRaw !== '' ? $passwordRaw : null;

            $plainToken = null;

            $user = new User;
            $user->organization_id = $organization->id;
            $user->is_platform = false;
            $user->name = $name;
            $user->email = $email;
            $user->user_type = UserType::Internal;

            $inviteSent = false;
            $welcomeEmailSent = false;

            if ($passwordPlain !== null) {
                $user->password = $passwordPlain;
                $user->account_status = UserAccountStatus::Active;
            } else {
                $user->password = null;
                $user->account_status = UserAccountStatus::Invited;
                $plainToken = Str::random(56);
                $user->invitation_token_hash = hash('sha256', $plainToken);
                $user->invitation_expires_at = now()->addDays(
                    max(1, (int) config('smartdocs.tenant_invitation.expiry_days', 7)),
                );
            }

            $user->save();
            $user->assignRole(UserRole::Admin->value);

            $this->auditLogger->log(
                action: AuditAction::UserCreated,
                actor: $actor,
                actorType: ActorType::User,
                entityType: User::class,
                entityId: (string) $user->uuid,
                beforeState: null,
                afterState: [
                    'name' => $user->name,
                    'email' => $user->email,
                    'roles' => $user->getRoleNames()->values()->all(),
                    'account_status' => $user->account_status?->value,
                ],
                metadata: ['context' => 'platform_primary_admin', 'organization_uuid' => $organization->uuid],
                organizationId: (int) $organization->id,
            );

            if ($passwordPlain === null && $plainToken !== null) {
                Mail::to($user->email)->queue(new TenantPrimaryAdminInvitationMail(
                    organization: $organization->fresh() ?? $organization,
                    invitedUser: $user->fresh() ?? $user,
                    plainToken: $plainToken,
                ));
                $inviteSent = true;
            }

            if ($passwordPlain !== null) {
                Mail::to($user->email)->queue(new TenantPrimaryAdminWelcomeMail(
                    organization: $organization->fresh() ?? $organization,
                    adminUser: $user->fresh() ?? $user,
                ));
                $welcomeEmailSent = true;
            }

            return [
                'organization' => $organization->fresh() ?? $organization,
                'primary_admin' => $user->fresh() ?? $user,
                'invite_sent' => $inviteSent,
                'welcome_email_sent' => $welcomeEmailSent,
            ];
        });
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function organizationPayload(array $validated): array
    {
        $keys = [
            'name',
            'slug',
            'timezone',
            'retention_profile',
            'business_category_uuid',
            'business_type',
            'team_member_limit',
            'subscription_status',
            'subscription_plan',
            'plan_monthly_price_cents',
            'billing_cycle',
            'trial_ends_at',
            'subscribed_at',
            'subscription_canceled_at',
            'health_score',
            'referral_code',
            'billing_email',
        ];

        return array_intersect_key($validated, array_flip($keys));
    }
}
