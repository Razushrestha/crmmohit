<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $table): void {
            $table->string('subscription_status', 24)
                ->default('trialing')
                ->after('team_member_limit');
            $table->string('subscription_plan', 64)
                ->nullable()
                ->after('subscription_status');
            $table->unsignedInteger('plan_monthly_price_cents')
                ->nullable()
                ->after('subscription_plan');
            $table->string('billing_cycle', 16)
                ->default('monthly')
                ->after('plan_monthly_price_cents');
            $table->timestamp('trial_ends_at')->nullable()->after('billing_cycle');
            $table->timestamp('subscribed_at')->nullable()->after('trial_ends_at');
            $table->timestamp('subscription_canceled_at')->nullable()->after('subscribed_at');
            $table->timestamp('suspended_at')->nullable()->after('subscription_canceled_at');
            $table->unsignedTinyInteger('health_score')->nullable()->after('suspended_at');

            $table->index(['subscription_status']);
            $table->index(['subscription_plan']);
            $table->index(['business_type']);
        });
    }

    public function down(): void
    {
        Schema::table('organizations', function (Blueprint $table): void {
            $table->dropIndex(['subscription_status']);
            $table->dropIndex(['subscription_plan']);
            $table->dropIndex(['business_type']);
            $table->dropColumn([
                'subscription_status',
                'subscription_plan',
                'plan_monthly_price_cents',
                'billing_cycle',
                'trial_ends_at',
                'subscribed_at',
                'subscription_canceled_at',
                'suspended_at',
                'health_score',
            ]);
        });
    }
};

