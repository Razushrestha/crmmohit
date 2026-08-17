<?php

namespace App\Console\Commands;

use App\Domain\Enums\UserRole;
use App\Domain\Enums\UserType;
use App\Models\Organization;
use App\Models\User;
use App\Support\LocalDemoPlatformUser;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Console\Command;

/**
 * Repairs demo login accounts without running the heavy DemoOrganizationSeeder dataset.
 * Fixes common local setup issues (empty DB, wrong password row after composite-unique mismatch).
 */
final class EnsureLocalDemoAccounts extends Command
{
    protected $signature = 'smartdocs:ensure-local-demo {--force : Allow outside local/dev/testing (dangerous)}';

    protected $description = 'Ensure SmartDocs demo org + platform/broker login accounts exist (local/dev only).';

    public function handle(): int
    {
        if (! $this->option('force') && ! app()->environment(['local', 'development', 'dev', 'testing'])) {
            $this->error('Run only in local/dev/testing, or pass --force (not recommended on production).');

            return self::FAILURE;
        }

        $this->call('db:seed', ['--class' => RolesAndPermissionsSeeder::class]);

        $organization = Organization::firstOrCreate(
            ['slug' => 'smartdocs-demo'],
            [
                'name' => 'SmartDocs Demo',
                'timezone' => config('app.timezone', 'UTC'),
                'retention_profile' => config('smartdocs.retention.default_profile', 'standard'),
                'business_type' => 'mortgage_finance',
                'team_member_limit' => 5,
                'subscription_status' => 'active',
                'subscription_plan' => 'demo-growth',
                'plan_monthly_price_cents' => 49900,
                'billing_cycle' => 'monthly',
                'subscribed_at' => now()->subDays(30),
                'health_score' => 82,
            ],
        );

        $this->upsertInternalTenantUser(
            organizationId: $organization->id,
            email: env('SEED_ADMIN_EMAIL', 'admin@smartdocs.local'),
            name: env('SEED_ADMIN_NAME', 'SmartDocs Admin'),
            password: env('SEED_ADMIN_PASSWORD', 'ChangeMe!123'),
            role: UserRole::Admin,
        );

        $this->upsertInternalTenantUser(
            organizationId: $organization->id,
            email: 'broker@smartdocs.local',
            name: 'Demo Broker',
            password: 'Broker!123',
            role: UserRole::Broker,
        );

        $this->upsertInternalTenantUser(
            organizationId: $organization->id,
            email: 'ops@smartdocs.local',
            name: 'Demo Operations',
            password: 'Ops!12345',
            role: UserRole::Operations,
        );

        $platformEmail = env('SEED_PLATFORM_EMAIL', 'platform@smartdocs.local');
        $platformPassword = env('SEED_PLATFORM_PASSWORD', 'Platform!12345');

        if (! app()->environment(['local', 'testing', 'development', 'dev'])
            && $platformPassword === 'Platform!12345') {
            $this->error('Refusing default SEED_PLATFORM_PASSWORD outside local/dev/testing.');

            return self::FAILURE;
        }

        LocalDemoPlatformUser::restoreTrashedAndDedupe($platformEmail);

        $platform = User::withoutGlobalScope('organization')->updateOrCreate(
            [
                'email' => $platformEmail,
                'organization_id' => null,
            ],
            [
                'is_platform' => true,
                'name' => env('SEED_PLATFORM_NAME', 'Platform Operator'),
                'user_type' => UserType::Internal->value,
                'password' => $platformPassword,
                'email_verified_at' => now(),
            ],
        );

        if (! $platform->hasRole(UserRole::SystemOperator->value)) {
            $platform->assignRole(UserRole::SystemOperator->value);
        }

        $this->info('Local demo accounts ready.');
        $this->line('  Platform admin: '.$platformEmail.' / (SEED_PLATFORM_PASSWORD or Platform!12345)');
        $this->line('  Tenant broker: broker@smartdocs.local / Broker!123');
        $this->line('  Tenant admin: '.env('SEED_ADMIN_EMAIL', 'admin@smartdocs.local').' / (SEED_ADMIN_PASSWORD or ChangeMe!123)');

        return self::SUCCESS;
    }

    private function upsertInternalTenantUser(
        int $organizationId,
        string $email,
        string $name,
        string $password,
        UserRole $role,
    ): void {
        $user = User::withoutGlobalScope('organization')->updateOrCreate(
            [
                'email' => $email,
                'organization_id' => $organizationId,
            ],
            [
                'name' => $name,
                'user_type' => UserType::Internal->value,
                'password' => $password,
                'email_verified_at' => now(),
                'is_platform' => false,
            ],
        );

        if (! $user->hasRole($role->value)) {
            $user->assignRole($role->value);
        }
    }
}
