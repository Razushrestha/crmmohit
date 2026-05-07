<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();

            $table->foreignId('request_id')
                ->constrained('requests')
                ->cascadeOnUpdate()
                ->cascadeOnDelete();

            // Denormalised snapshot fields so future template edits don't
            // retroactively change an in-flight request (PRD section A2).
            $table->string('name');
            $table->string('category', 120)->nullable();
            $table->text('description')->nullable();
            $table->boolean('is_required')->default(true);
            $table->json('accepted_formats')->nullable();
            $table->unsignedSmallInteger('max_size_mb')->default(20);
            $table->unsignedInteger('position')->default(0);

            // Per-document lifecycle. Distinct from request-level state.
            //   requested   — initial (never uploaded)
            //   submitted   — applicant uploaded, pending broker review
            //   approved    — broker approved current version
            //   rejected    — broker rejected; needs re-upload
            //   not_applicable — applicant said "I do not have this"
            $table->string('status', 20)->default('requested');

            $table->text('reject_reason')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('rejected_at')->nullable();

            $table->timestamps();

            $table->index(['request_id', 'status']);
            $table->index(['request_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
