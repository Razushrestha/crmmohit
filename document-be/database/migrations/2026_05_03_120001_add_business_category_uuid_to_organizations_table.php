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
            $table->uuid('business_category_uuid')->nullable()->after('business_type');
            $table->index('business_category_uuid');
        });

        $driver = Schema::getConnection()->getDriverName();
        if ($driver === 'sqlite') {
            DB::statement('
                UPDATE organizations
                SET business_category_uuid = (
                    SELECT i.uuid FROM platform_industries AS i
                    WHERE i.key = organizations.business_type
                )
                WHERE business_type IS NOT NULL
            ');
        } else {
            DB::statement('
                UPDATE organizations o
                INNER JOIN platform_industries i ON i.`key` = o.business_type
                SET o.business_category_uuid = i.uuid
                WHERE o.business_type IS NOT NULL
            ');
        }
    }

    public function down(): void
    {
        Schema::table('organizations', function (Blueprint $table): void {
            $table->dropIndex(['business_category_uuid']);
            $table->dropColumn('business_category_uuid');
        });
    }
};
