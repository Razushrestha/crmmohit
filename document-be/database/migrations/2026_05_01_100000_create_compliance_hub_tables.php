<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('compliance_alerts', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('organization_id')
                ->nullable()
                ->constrained('organizations')
                ->cascadeOnUpdate()
                ->nullOnDelete();
            $table->string('fingerprint', 160)->nullable()->index();
            $table->string('rule_code', 80)->nullable()->index();
            $table->string('severity', 20)->index();
            $table->string('status', 30)->index();
            $table->string('title');
            $table->text('description')->nullable();
            $table->text('resolution_note')->nullable();
            $table->foreignId('assigned_platform_user_id')
                ->nullable()
                ->constrained('users')
                ->cascadeOnUpdate()
                ->nullOnDelete();
            $table->json('metadata')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->foreignId('resolved_by_platform_user_id')
                ->nullable()
                ->constrained('users')
                ->cascadeOnUpdate()
                ->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['severity', 'status']);
            $table->index(['organization_id', 'created_at']);
        });

        Schema::create('compliance_alert_notes', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('compliance_alert_id')
                ->constrained('compliance_alerts')
                ->cascadeOnDelete()
                ->cascadeOnUpdate();
            $table->foreignId('author_platform_user_id')
                ->constrained('users')
                ->cascadeOnUpdate()
                ->restrictOnDelete();
            $table->text('body');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['compliance_alert_id', 'created_at']);
        });

        Schema::create('compliance_consent_records', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('organization_id')
                ->constrained('organizations')
                ->cascadeOnUpdate()
                ->restrictOnDelete();
            $table->unsignedBigInteger('source_audit_log_id')->nullable()->unique();
            $table->string('consent_type', 80)->index();
            $table->string('legal_version', 80)->nullable();
            $table->string('method', 40)->default('web_checkbox');
            $table->uuid('request_uuid')->nullable()->index();
            $table->string('subject_hint', 512)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 512)->nullable();
            $table->string('evidence_sha256', 64)->nullable()->index();
            $table->json('metadata')->nullable();
            $table->timestamp('revoked_at')->nullable()->index();
            $table->text('revoke_reason')->nullable();
            $table->foreignId('revoked_by_platform_user_id')
                ->nullable()
                ->constrained('users')
                ->cascadeOnUpdate()
                ->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['organization_id', 'created_at']);
            $table->foreign('source_audit_log_id')
                ->references('id')
                ->on('audit_logs')
                ->cascadeOnUpdate()
                ->nullOnDelete();
        });

        Schema::create('compliance_retention_policies', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('organization_id')
                ->nullable()
                ->constrained('organizations')
                ->cascadeOnUpdate()
                ->nullOnDelete();
            $table->string('name');
            $table->string('region', 80)->nullable()->index();
            $table->string('business_type_key', 120)->nullable()->index();
            $table->string('doc_category', 120)->nullable()->index();
            $table->string('action', 30)->default('notify');
            $table->unsignedInteger('retention_days')->default(2555);
            $table->boolean('legal_hold')->default(false);
            $table->boolean('is_active')->default(true)->index();
            $table->json('metadata')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['organization_id', 'is_active']);
        });

        Schema::create('compliance_retention_jobs', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('compliance_retention_policy_id')
                ->constrained('compliance_retention_policies')
                ->cascadeOnDelete()
                ->cascadeOnUpdate();
            $table->string('status', 30)->index();
            $table->timestamp('scheduled_at')->nullable();
            $table->timestamp('executed_at')->nullable();
            $table->unsignedInteger('records_matched')->default(0);
            $table->unsignedInteger('records_processed')->default(0);
            $table->boolean('dry_run')->default(false);
            $table->text('summary')->nullable();
            $table->timestamps();

            $table->index(['compliance_retention_policy_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('compliance_retention_jobs');
        Schema::dropIfExists('compliance_retention_policies');
        Schema::dropIfExists('compliance_consent_records');
        Schema::dropIfExists('compliance_alert_notes');
        Schema::dropIfExists('compliance_alerts');
    }
};
