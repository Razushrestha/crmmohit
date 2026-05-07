<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('document_library_items', function (Blueprint $table): void {
            $table->boolean('published_to_all_businesses')->default(false)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('document_library_items', function (Blueprint $table): void {
            $table->dropColumn('published_to_all_businesses');
        });
    }
};
