<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $table): void {
            $table->string('billing_email')->nullable()->after('subscription_plan');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->string('account_status', 20)->default('active')->after('user_type');
            $table->string('invitation_token_hash', 64)->nullable()->after('remember_token');
            $table->timestamp('invitation_expires_at')->nullable()->after('invitation_token_hash');

            $table->index('invitation_token_hash');
            $table->index('account_status');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['account_status', 'invitation_token_hash', 'invitation_expires_at']);
        });

        Schema::table('organizations', function (Blueprint $table): void {
            $table->dropColumn('billing_email');
        });
    }
};
