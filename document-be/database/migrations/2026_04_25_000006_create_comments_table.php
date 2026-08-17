<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('comments', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();

            $table->foreignId('request_id')
                ->constrained('requests')
                ->cascadeOnUpdate()
                ->cascadeOnDelete();

            // Nullable: request-level comments (general discussion) versus
            // document-level comments (e.g. "pay slip is expired, please
            // upload the current month").
            $table->foreignId('document_id')
                ->nullable()
                ->constrained('documents')
                ->cascadeOnUpdate()
                ->nullOnDelete();

            // Nullable for system-generated events (state changes, reminders
            // dispatched, etc).
            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            // Taxonomy of comment sources:
            //   comment    — free-form human note
            //   system     — state change, reminder fired, etc.
            //   approval   — broker approved a document
            //   rejection  — broker rejected a document (body = reason)
            //   upload     — applicant uploaded a file
            $table->string('kind', 16)->default('comment');

            $table->text('body');

            // Structured metadata for system events (e.g. old/new state,
            // version numbers). Null for human comments.
            $table->json('meta')->nullable();

            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index(['request_id', 'created_at']);
            $table->index(['document_id', 'created_at']);
            $table->index('deleted_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('comments');
    }
};
