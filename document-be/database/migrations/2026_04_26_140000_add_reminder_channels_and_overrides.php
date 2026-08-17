<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->json('reminder_channels')->nullable()->after('reminder_schedule');
        });

        Schema::table('requests', function (Blueprint $table): void {
            $table->json('reminder_schedule_override')->nullable()->after('reminders_sent');
            $table->json('reminder_channels_override')->nullable()->after('reminder_schedule_override');
        });
    }

    public function down(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->dropColumn(['reminder_schedule_override', 'reminder_channels_override']);
        });

        Schema::table('templates', function (Blueprint $table): void {
            $table->dropColumn('reminder_channels');
        });
    }
};
