<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('requests', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();

            $table->foreignId('organization_id')
                ->constrained('organizations')
                ->cascadeOnUpdate()
                ->cascadeOnDelete();

            // Template snapshot — nullable because manual requests have no
            // template, and we never want template edits to retroactively
            // mutate historical requests.
            $table->foreignId('template_id')
                ->nullable()
                ->constrained('templates')
                ->nullOnDelete();
            $table->string('template_name')->nullable();

            // Assignment. Broker scope is org-wide (per ADR), so this is
            // purely for accountability and analytics, not gating.
            $table->foreignId('assigned_broker_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->foreignId('created_by_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            // Applicant snapshot. We store email/phone directly so a request
            // can be sent before an Applicant user row exists (OTP flow
            // creates it lazily in a later batch).
            $table->string('primary_applicant_name');
            $table->string('primary_applicant_email')->nullable();
            $table->string('primary_applicant_phone', 32)->nullable();

            $table->boolean('has_secondary_applicant')->default(false);
            $table->string('secondary_applicant_name')->nullable();
            $table->string('secondary_applicant_email')->nullable();
            $table->string('secondary_applicant_phone', 32)->nullable();

            $table->string('loan_scenario', 120)->nullable();
            $table->text('notes')->nullable();

            // Spatie model-states persists the state class to this column.
            $table->string('state', 32)->default('draft');

            $table->timestamp('due_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('viewed_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('expired_at')->nullable();

            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index(['organization_id', 'state']);
            $table->index(['organization_id', 'assigned_broker_id']);
            $table->index(['organization_id', 'due_at']);
            $table->index('deleted_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('requests');
    }
};
