<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->foreignId('organization_id')->nullable()->change();
            $table->timestamp('published_at')->nullable()->after('archived_at');
        });

        Schema::table('document_categories', function (Blueprint $table): void {
            $table->dropUnique(['organization_id', 'name']);
            $table->foreignId('organization_id')->nullable()->change();
        });

        Schema::table('document_library_items', function (Blueprint $table): void {
            $table->foreignId('organization_id')->nullable()->change();
        });

        Schema::create('platform_industries', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('key', 64)->unique();
            $table->string('label', 120);
            $table->unsignedInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_industries');

        Schema::table('document_library_items', function (Blueprint $table): void {
            $table->foreignId('organization_id')->nullable(false)->change();
        });

        Schema::table('document_categories', function (Blueprint $table): void {
            $table->foreignId('organization_id')->nullable(false)->change();
            $table->unique(['organization_id', 'name']);
        });

        Schema::table('templates', function (Blueprint $table): void {
            $table->dropColumn('published_at');
            $table->foreignId('organization_id')->nullable(false)->change();
        });
    }
};

