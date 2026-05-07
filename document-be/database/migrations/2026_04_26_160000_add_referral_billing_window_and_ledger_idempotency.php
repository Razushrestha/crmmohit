<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->timestamp('referral_reward_window_ends_at')
                ->nullable()
                ->after('referred_by_user_id');
        });

        Schema::table('referral_credit_ledger', function (Blueprint $table) {
            $table->string('idempotency_key', 120)
                ->nullable()
                ->unique()
                ->after('source');
        });
    }

    public function down(): void
    {
        Schema::table('referral_credit_ledger', function (Blueprint $table) {
            $table->dropUnique(['idempotency_key']);
            $table->dropColumn('idempotency_key');
        });

        Schema::table('organizations', function (Blueprint $table) {
            $table->dropColumn('referral_reward_window_ends_at');
        });
    }
};
