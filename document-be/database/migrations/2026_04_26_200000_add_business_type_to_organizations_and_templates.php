<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $table): void {
            $table->string('business_type', 64)->nullable()->after('timezone');
        });

        Schema::table('templates', function (Blueprint $table): void {
            $table->string('business_type', 64)->nullable()->after('organization_id');
            $table->index(['organization_id', 'business_type', 'archived_at']);
        });

        // Existing tenants: keep access without blocking on onboarding.
        DB::table('organizations')->whereNull('business_type')->update([
            'business_type' => 'other',
        ]);
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->dropIndex(['organization_id', 'business_type', 'archived_at']);
            $table->dropColumn('business_type');
        });

        Schema::table('organizations', function (Blueprint $table): void {
            $table->dropColumn('business_type');
        });
    }
};
