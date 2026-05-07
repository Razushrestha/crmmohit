<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('support_tickets', function (Blueprint $table): void {
            $table->json('attachments')->nullable()->after('description');
        });

        Schema::table('support_ticket_messages', function (Blueprint $table): void {
            $table->json('attachments')->nullable()->after('body');
        });
    }

    public function down(): void
    {
        Schema::table('support_tickets', function (Blueprint $table): void {
            $table->dropColumn('attachments');
        });

        Schema::table('support_ticket_messages', function (Blueprint $table): void {
            $table->dropColumn('attachments');
        });
    }
};
