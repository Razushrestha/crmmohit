<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('requests', function (Blueprint $table) {
            $table->boolean('allow_portal_upload_after_due_at')
                ->nullable()
                ->after('due_at')
                ->comment('When set, overrides org default for portal uploads after due_at is past.');
        });
    }

    public function down(): void
    {
        Schema::table('requests', function (Blueprint $table) {
            $table->dropColumn('allow_portal_upload_after_due_at');
        });
    }
};
