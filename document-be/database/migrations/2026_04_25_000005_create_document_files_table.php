<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_files', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();

            $table->foreignId('document_id')
                ->constrained('documents')
                ->cascadeOnUpdate()
                ->cascadeOnDelete();

            $table->foreignId('uploaded_by_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            // Version 1 on first upload; increments on re-upload. We never
            // hard-delete superseded versions — regulatory audit trail.
            $table->unsignedInteger('version')->default(1);
            $table->boolean('is_active')->default(true);

            // Client-provided filename (display only).
            $table->string('filename');

            // Opaque R2 object key. We store as text in case customers opt
            // into per-request UUID prefixes in a later feature.
            $table->string('storage_path', 512);
            $table->string('storage_disk', 32)->default('r2');

            $table->string('mime_type', 120);
            $table->unsignedBigInteger('size_bytes');
            $table->string('sha256', 64)->nullable();

            // Virus-scan lifecycle. Real implementation lands in a later
            // batch; scaffold the columns now so the state machine can
            // reference them.
            $table->string('virus_scan_status', 20)->default('pending');
            $table->json('virus_scan_result')->nullable();
            $table->timestamp('scanned_at')->nullable();

            $table->timestamp('uploaded_at')->nullable();
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->unique(['document_id', 'version']);
            $table->index(['document_id', 'is_active']);
            $table->index('virus_scan_status');
            $table->index('deleted_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_files');
    }
};
