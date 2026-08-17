<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_metadata_extractions', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('document_id')->constrained('documents')->cascadeOnDelete();
            $table->foreignId('document_file_id')->constrained('document_files')->cascadeOnDelete();
            $table->string('status', 32)->default('pending');
            $table->string('document_type', 64)->nullable();
            $table->string('ocr_provider', 64)->nullable();
            $table->string('ai_provider', 64)->nullable();
            $table->longText('ocr_text')->nullable();
            $table->json('extracted_data')->nullable();
            $table->json('confidence_scores')->nullable();
            $table->decimal('overall_confidence', 5, 2)->nullable();
            $table->json('override_data')->nullable();
            $table->text('override_reason')->nullable();
            $table->foreignId('overridden_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('overridden_at')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->text('error_message')->nullable();
            $table->timestamps();

            $table->index(['organization_id', 'document_type']);
            $table->index(['document_id', 'status']);
            $table->index(['document_file_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_metadata_extractions');
    }
};
