<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('template_documents', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();

            $table->foreignId('template_id')
                ->constrained('templates')
                ->cascadeOnUpdate()
                ->cascadeOnDelete();

            $table->string('name');
            $table->string('category', 120)->nullable();
            $table->text('description')->nullable();

            $table->boolean('is_required')->default(true);

            // Example: ["pdf", "jpg", "png", "docx"]. Null => broker template
            // defaults (enforced in the Action layer against allow-list).
            $table->json('accepted_formats')->nullable();
            $table->unsignedSmallInteger('max_size_mb')->default(20);

            // Conditional visibility rules. Example:
            //   {"field": "employment_type", "op": "eq", "value": "self_employed"}
            // Evaluated server-side when materialising documents per request.
            $table->json('visibility_rules')->nullable();

            $table->unsignedInteger('position')->default(0);

            $table->timestamps();

            $table->index(['template_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('template_documents');
    }
};
