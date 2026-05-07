<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('document_categories', function (Blueprint $table): void {
            $table->boolean('visible_to_tenants')->default(false)->after('published_to_all_businesses');
        });

        // Existing platform defaults were implicitly live for tenants before this flag existed.
        DB::table('document_categories')
            ->whereNull('organization_id')
            ->update(['visible_to_tenants' => true]);
    }

    public function down(): void
    {
        Schema::table('document_categories', function (Blueprint $table): void {
            $table->dropColumn('visible_to_tenants');
        });
    }
};
