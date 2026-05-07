<?php

namespace Database\Seeders;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\OtpChannel;
use App\Domain\Enums\UserRole;
use App\Domain\Enums\UserType;
use App\Models\AuditLog;
use App\Models\Comment;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use App\Support\LocalDemoPlatformUser;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class DemoOrganizationSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production')) {
            throw new \RuntimeException('DemoOrganizationSeeder is blocked in production.');
        }

        // When run via --class=DemoOrganizationSeeder, roles may not exist yet; avoid duplicating
        // RolesAndPermissionsSeeder on full `db:seed` (DatabaseSeeder already runs it first).
        if (! Role::query()
            ->where('name', UserRole::SystemOperator->value)
            ->where('guard_name', 'sanctum')
            ->exists()) {
            $this->call(RolesAndPermissionsSeeder::class);
        }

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

        $this->seedInternal(
            organizationId: $organization->id,
            email: env('SEED_ADMIN_EMAIL', 'admin@smartdocs.local'),
            name: env('SEED_ADMIN_NAME', 'SmartDocs Admin'),
            password: env('SEED_ADMIN_PASSWORD', 'ChangeMe!123'),
            role: UserRole::Admin,
        );

        $this->seedInternal(
            organizationId: $organization->id,
            email: 'broker@smartdocs.local',
            name: 'Demo Broker',
            password: 'Broker!123',
            role: UserRole::Broker,
        );

        $this->seedInternal(
            organizationId: $organization->id,
            email: 'ops@smartdocs.local',
            name: 'Demo Operations',
            password: 'Ops!12345',
            role: UserRole::Operations,
        );

        $this->seedExternal(
            organizationId: $organization->id,
            email: 'applicant@smartdocs.local',
            phone: '+61400000001',
            name: 'Demo Primary Applicant',
            role: UserRole::PrimaryApplicant,
        );

        $this->seedPlatformOperator();
        $this->seedExpandedPlatformDataset();
    }

    private function seedInternal(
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

    private function seedExternal(
        int $organizationId,
        string $email,
        string $phone,
        string $name,
        UserRole $role,
    ): void {
        $user = User::withoutGlobalScope('organization')->firstOrCreate(
            [
                'email' => $email,
                'organization_id' => $organizationId,
            ],
            [
                'name' => $name,
                'phone' => $phone,
                'user_type' => UserType::External->value,
                'password' => null,
                'preferred_otp_channel' => OtpChannel::Email->value,
                'email_verified_at' => now(),
            ],
        );

        if (! $user->hasRole($role->value)) {
            $user->assignRole($role->value);
        }
    }

    private function seedPlatformOperator(): void
    {
        $email = env('SEED_PLATFORM_EMAIL', 'platform@smartdocs.local');
        $password = env('SEED_PLATFORM_PASSWORD', 'Platform!12345');
        // This seeder never runs in production (see top of run()). Allow the
        // default demo password in common non-prod env names so `db:seed`
        // succeeds when APP_ENV is e.g. `development` instead of `local`.
        if (! app()->environment(['local', 'testing', 'development', 'dev'])
            && $password === 'Platform!12345') {
            throw new \RuntimeException('SEED_PLATFORM_PASSWORD must be overridden outside local/dev/testing.');
        }

        LocalDemoPlatformUser::restoreTrashedAndDedupe($email);

        $user = User::withoutGlobalScope('organization')->updateOrCreate(
            [
                'email' => $email,
                'organization_id' => null,
            ],
            [
                'is_platform' => true,
                'name' => env('SEED_PLATFORM_NAME', 'Platform Operator'),
                'user_type' => UserType::Internal->value,
                'password' => $password,
                'email_verified_at' => now(),
            ],
        );

        if (! $user->hasRole(UserRole::SystemOperator->value)) {
            $user->assignRole(UserRole::SystemOperator->value);
        }
    }

    private function seedExpandedPlatformDataset(): void
    {
        $faker = fake();
        $businessTypes = ['mortgage_finance', 'accounting', 'legal', 'education'];
        $plans = [
            ['starter', 9900],
            ['growth', 19900],
            ['enterprise', 49900],
        ];
        $statuses = ['active', 'trialing', 'past_due', 'suspended'];
        $platformNames = [
            ['Finance Admin', UserRole::PlatformViewer],
            ['Support Agent', UserRole::SystemOperator],
            ['Compliance Officer', UserRole::PlatformAuditor],
            ['Read Only Ops', UserRole::PlatformViewer],
        ];

        foreach ($platformNames as [$name, $role]) {
            $email = Str::slug((string) $name, '.').'@smartdocs.local';
            $user = User::withoutGlobalScope('organization')->updateOrCreate(
                [
                    'email' => $email,
                    'organization_id' => null,
                ],
                [
                    'is_platform' => true,
                    'name' => (string) $name,
                    'user_type' => UserType::Internal->value,
                    'password' => 'Platform!12345',
                    'email_verified_at' => now(),
                    'last_login_at' => now()->subMinutes(random_int(5, 800)),
                    'last_login_ip' => $faker->ipv4(),
                ],
            );
            if (! $user->hasRole($role->value)) {
                $user->assignRole($role->value);
            }
        }

        for ($i = 1; $i <= 50; $i++) {
            $name = "Demo Tenant {$i}";
            $slug = "demo-tenant-{$i}";
            $status = $statuses[($i - 1) % count($statuses)];
            [$plan, $price] = $plans[($i - 1) % count($plans)];
            $businessType = $businessTypes[($i - 1) % count($businessTypes)];
            $createdAt = now()->subDays(random_int(5, 120));
            $sentAt = now()->subDays(random_int(1, 20));

            $org = Organization::firstOrCreate(
                ['slug' => $slug],
                [
                    'name' => $name,
                    'timezone' => 'Australia/Sydney',
                    'retention_profile' => 'standard',
                    'business_type' => $businessType,
                    'team_member_limit' => random_int(5, 30),
                    'subscription_status' => $status,
                    'subscription_plan' => $plan,
                    'plan_monthly_price_cents' => $price,
                    'billing_cycle' => 'monthly',
                    'subscribed_at' => $createdAt->copy()->addDays(2),
                    'trial_ends_at' => $createdAt->copy()->addDays(14),
                    'health_score' => random_int(35, 95),
                    'suspended_at' => $status === 'suspended' ? now()->subDays(random_int(1, 8)) : null,
                    'created_at' => $createdAt,
                    'updated_at' => now(),
                ],
            );

            $admin = User::withoutGlobalScope('organization')->updateOrCreate(
                [
                    'email' => "admin+{$slug}@smartdocs.local",
                    'organization_id' => $org->id,
                ],
                [
                    'is_platform' => false,
                    'name' => "{$name} Admin",
                    'user_type' => UserType::Internal->value,
                    'password' => 'ChangeMe!123',
                    'email_verified_at' => now(),
                    'last_login_at' => now()->subDays(random_int(0, 20)),
                    'last_login_ip' => $faker->ipv4(),
                ],
            );
            if (! $admin->hasRole(UserRole::Admin->value)) {
                $admin->assignRole(UserRole::Admin->value);
            }

            $broker = User::withoutGlobalScope('organization')->updateOrCreate(
                [
                    'email' => "broker+{$slug}@smartdocs.local",
                    'organization_id' => $org->id,
                ],
                [
                    'is_platform' => false,
                    'name' => "{$name} Broker",
                    'user_type' => UserType::Internal->value,
                    'password' => 'Broker!123',
                    'email_verified_at' => now(),
                    'last_login_at' => now()->subDays(random_int(0, 30)),
                    'last_login_ip' => $faker->ipv4(),
                ],
            );
            if (! $broker->hasRole(UserRole::Broker->value)) {
                $broker->assignRole(UserRole::Broker->value);
            }

            $requestCount = $i <= 20 ? 3 : 2;
            for ($r = 1; $r <= $requestCount; $r++) {
                $dr = DocumentRequest::query()->firstOrCreate(
                    [
                        'organization_id' => $org->id,
                        'primary_applicant_email' => "applicant{$r}+{$slug}@example.com",
                    ],
                    [
                        'template_name' => ucfirst(str_replace('_', ' ', $businessType)).' Checklist',
                        'created_by_id' => $admin->id,
                        'assigned_broker_id' => $broker->id,
                        'primary_applicant_name' => $faker->name(),
                        'primary_applicant_phone' => '+614'.random_int(10000000, 99999999),
                        'state' => $status === 'suspended' ? 'in_progress' : ($r % 3 === 0 ? 'awaiting_review' : 'in_progress'),
                        'due_at' => $sentAt->copy()->addDays(10 + $r),
                        'sent_at' => $sentAt,
                        'created_at' => $sentAt->copy()->subDay(),
                        'updated_at' => now()->subHours(random_int(1, 48)),
                    ],
                );

                $doc = Document::query()->firstOrCreate(
                    [
                        'request_id' => $dr->id,
                        'name' => 'Driving Licence',
                    ],
                    [
                        'category' => 'Identification',
                        'description' => 'Government photo ID',
                        'is_required' => true,
                        'applies_to_primary' => true,
                        'applies_to_secondary' => false,
                        'accepted_formats' => ['pdf', 'jpg', 'png'],
                        'max_size_mb' => 20,
                        'position' => 1,
                        'status' => 'requested',
                    ],
                );

                Comment::query()->firstOrCreate(
                    [
                        'request_id' => $dr->id,
                        'kind' => Comment::KIND_COMMENT,
                        'body' => "Initial note for {$slug} request {$r}",
                    ],
                    [
                        'document_id' => null,
                        'user_id' => $broker->id,
                        'meta' => null,
                        'created_at' => now()->subDays(random_int(0, 10)),
                    ],
                );

                AuditLog::query()->firstOrCreate(
                    [
                        'organization_id' => $org->id,
                        'action' => AuditAction::RequestCreated->value,
                        'entity_type' => DocumentRequest::class,
                        'entity_id' => (string) $dr->id,
                    ],
                    [
                        'uuid' => (string) Str::uuid(),
                        'actor_user_id' => $admin->id,
                        'actor_type' => ActorType::User->value,
                        'actor_role' => UserRole::Admin->value,
                        'metadata' => [
                            'request_uuid' => (string) $dr->uuid,
                            'source' => 'seed',
                        ],
                        'created_at' => now()->subDays(random_int(0, 30)),
                    ],
                );

                AuditLog::query()->create([
                    'uuid' => (string) Str::uuid(),
                    'organization_id' => $org->id,
                    'actor_user_id' => $broker->id,
                    'actor_type' => ActorType::User->value,
                    'actor_role' => UserRole::Broker->value,
                    'action' => AuditAction::CommentCreated->value,
                    'entity_type' => Comment::class,
                    'entity_id' => (string) random_int(1000, 999999),
                    'after_state' => [
                        'request_id' => $dr->id,
                        'request_uuid' => (string) $dr->uuid,
                        'kind' => Comment::KIND_COMMENT,
                        'body_excerpt' => 'Seeded support comment for demo timeline.',
                    ],
                    'metadata' => [
                        'request_uuid' => (string) $dr->uuid,
                    ],
                    'ip_address' => $faker->ipv4(),
                    'user_agent' => 'Seeder/1.0',
                    'created_at' => Carbon::now()->subDays(random_int(0, 30))->subMinutes(random_int(0, 1200)),
                ]);

                if ($status === 'past_due' || $status === 'suspended') {
                    AuditLog::query()->create([
                        'uuid' => (string) Str::uuid(),
                        'organization_id' => $org->id,
                        'actor_user_id' => $admin->id,
                        'actor_type' => ActorType::User->value,
                        'actor_role' => UserRole::Admin->value,
                        'action' => AuditAction::RequestReminderSent->value,
                        'entity_type' => DocumentRequest::class,
                        'entity_id' => (string) $dr->id,
                        'metadata' => [
                            'channels' => ['email', 'sms'],
                            'request_uuid' => (string) $dr->uuid,
                        ],
                        'created_at' => Carbon::now()->subDays(random_int(0, 15)),
                    ]);
                }

                // Keep one linked doc referenced for in-app list consistency.
                $doc->touch();
            }
        }
    }
}
