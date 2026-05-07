<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('organizations', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('timezone', 100)->default('UTC');
            $table->string('retention_profile', 20)->default('standard');
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index(['deleted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('organizations');
    }
};
