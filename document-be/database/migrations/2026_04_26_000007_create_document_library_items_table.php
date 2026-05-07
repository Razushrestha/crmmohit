<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_library_items', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();

            $table->foreignId('organization_id')
                ->constrained('organizations')
                ->cascadeOnUpdate()
                ->cascadeOnDelete();

            $table->string('name', 180);
            $table->string('category', 120)->nullable();
            $table->text('default_description')->nullable();
            $table->boolean('applies_to_primary')->default(true);
            $table->boolean('applies_to_secondary')->default(false);
            $table->json('accepted_formats')->nullable();
            $table->unsignedSmallInteger('max_size_mb')->default(20);
            $table->json('tags')->nullable();
            $table->string('status', 20)->default('active');
            $table->unsignedInteger('position')->default(0);

            $table->foreignId('created_by_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('updated_by_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->timestamps();

            $table->index(['organization_id', 'status', 'category']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_library_items');
    }
};
