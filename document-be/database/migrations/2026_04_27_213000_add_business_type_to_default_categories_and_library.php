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
            $table->string('business_type', 64)->nullable()->after('organization_id');
            $table->index(['organization_id', 'business_type', 'status'], 'doc_categories_org_business_status_idx');
        });

        Schema::table('document_library_items', function (Blueprint $table): void {
            $table->string('business_type', 64)->nullable()->after('organization_id');
            $table->index(['organization_id', 'business_type', 'status'], 'doc_library_org_business_status_idx');
        });

        DB::table('document_categories')
            ->whereNull('organization_id')
            ->whereNull('business_type')
            ->update(['business_type' => 'other']);

        DB::table('document_library_items')
            ->whereNull('organization_id')
            ->whereNull('business_type')
            ->update(['business_type' => 'other']);
    }

    public function down(): void
    {
        Schema::table('document_library_items', function (Blueprint $table): void {
            $table->dropIndex('doc_library_org_business_status_idx');
            $table->dropColumn('business_type');
        });

        Schema::table('document_categories', function (Blueprint $table): void {
            $table->dropIndex('doc_categories_org_business_status_idx');
            $table->dropColumn('business_type');
        });
    }
};
