<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('data_subject_requests', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();

            $table->foreignId('organization_id')
                ->constrained('organizations')
                ->cascadeOnUpdate()
                ->cascadeOnDelete();

            $table->foreignId('requested_by_user_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->string('subject_type', 32)->default('applicant');
            $table->string('subject_name', 255)->nullable();
            $table->string('subject_email', 255);
            $table->string('request_type', 32);
            $table->string('status', 32)->default('open');
            $table->string('legal_region', 32)->nullable();
            $table->text('request_notes')->nullable();
            $table->text('resolution_notes')->nullable();
            $table->json('result_payload')->nullable();
            $table->timestamp('due_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index(['organization_id', 'status']);
            $table->index(['organization_id', 'subject_email']);
            $table->index(['organization_id', 'request_type']);
            $table->index(['organization_id', 'due_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('data_subject_requests');
    }
};
