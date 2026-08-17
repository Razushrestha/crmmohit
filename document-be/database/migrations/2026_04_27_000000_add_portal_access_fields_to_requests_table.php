<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->timestamp('portal_identity_verified_at')->nullable()->after('escalation_recipient_override');
            $table->string('portal_verified_channel', 12)->nullable()->after('portal_identity_verified_at');
            $table->string('portal_verified_identifier', 255)->nullable()->after('portal_verified_channel');
            $table->timestamp('portal_terms_accepted_at')->nullable()->after('portal_verified_identifier');
            $table->timestamp('portal_privacy_accepted_at')->nullable()->after('portal_terms_accepted_at');
            $table->string('portal_consent_ip', 45)->nullable()->after('portal_privacy_accepted_at');
            $table->string('portal_consent_user_agent', 500)->nullable()->after('portal_consent_ip');
        });
    }

    public function down(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->dropColumn([
                'portal_identity_verified_at',
                'portal_verified_channel',
                'portal_verified_identifier',
                'portal_terms_accepted_at',
                'portal_privacy_accepted_at',
                'portal_consent_ip',
                'portal_consent_user_agent',
            ]);
        });
    }
};
