<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->unsignedInteger('escalation_after_days_override')
                ->nullable()
                ->after('reminder_channels_override');
            $table->string('escalation_recipient_override', 32)
                ->nullable()
                ->after('escalation_after_days_override');
        });
    }

    public function down(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->dropColumn([
                'escalation_after_days_override',
                'escalation_recipient_override',
            ]);
        });
    }
};
