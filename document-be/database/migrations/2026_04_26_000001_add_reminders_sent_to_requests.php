<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            // Idempotence marker for the reminder scheduler. Holds the list
            // of day-offsets we've already emailed for, so subsequent passes
            // of the job don't re-send the same reminder. Nullable so
            // existing rows migrate without backfill.
            $table->json('reminders_sent')->nullable()->after('expired_at');
        });
    }

    public function down(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->dropColumn('reminders_sent');
        });
    }
};
