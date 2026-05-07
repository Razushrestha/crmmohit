<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('template_documents', function (Blueprint $table): void {
            $table->boolean('applies_to_primary')->default(true)->after('is_required');
            $table->boolean('applies_to_secondary')->default(false)->after('applies_to_primary');
        });

        Schema::table('documents', function (Blueprint $table): void {
            $table->boolean('applies_to_primary')->default(true)->after('is_required');
            $table->boolean('applies_to_secondary')->default(false)->after('applies_to_primary');
        });
    }

    public function down(): void
    {
        Schema::table('template_documents', function (Blueprint $table): void {
            $table->dropColumn(['applies_to_primary', 'applies_to_secondary']);
        });

        Schema::table('documents', function (Blueprint $table): void {
            $table->dropColumn(['applies_to_primary', 'applies_to_secondary']);
        });
    }
};
