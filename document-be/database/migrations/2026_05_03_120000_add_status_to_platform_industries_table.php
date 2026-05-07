<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_industries', function (Blueprint $table): void {
            $table->string('status', 32)->default('active')->after('is_active');
        });

        DB::table('platform_industries')->update([
            'status' => DB::raw("CASE WHEN is_active = 1 THEN 'active' ELSE 'archived' END"),
        ]);
    }

    public function down(): void
    {
        Schema::table('platform_industries', function (Blueprint $table): void {
            $table->dropColumn('status');
        });
    }
};
