<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('template_documents', function (Blueprint $table): void {
            $table->foreignId('document_library_item_id')
                ->nullable()
                ->after('template_id')
                ->constrained('document_library_items')
                ->nullOnDelete();
        });

        Schema::table('documents', function (Blueprint $table): void {
            $table->foreignId('document_library_item_id')
                ->nullable()
                ->after('request_id')
                ->constrained('document_library_items')
                ->nullOnDelete();
            $table->index(['document_library_item_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('documents', function (Blueprint $table): void {
            $table->dropForeign(['document_library_item_id']);
            $table->dropColumn('document_library_item_id');
        });

        Schema::table('template_documents', function (Blueprint $table): void {
            $table->dropForeign(['document_library_item_id']);
            $table->dropColumn('document_library_item_id');
        });
    }
};
