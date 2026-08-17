<?php

namespace App\Console\Commands;

use App\Models\DocumentRequest;
use App\Models\Template;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class PurgeExpiredRecycleBin extends Command
{
    protected $signature = 'recycle:purge {--days= : Override configured retention}';

    protected $description = 'Permanently delete soft-deleted document requests and templates past recycle-bin retention.';

    public function handle(): int
    {
        $days = (int) ($this->option('days') ?: 0);
        if ($days < 1) {
            $days = (int) config('smartdocs.recycle_bin.retention_days', 60);
        }
        $before = Carbon::now()->subDays($days);
        if ($this->getOutput() !== null) {
            $this->info("Purging trashed items deleted on or before {$before->toIso8601String()} ({$days} day retention)…");
        }
        $rCount = 0;
        DocumentRequest::onlyTrashed()
            ->where('deleted_at', '<', $before)
            ->get()
            ->each(function (DocumentRequest $m) use (&$rCount): void {
                $m->forceDelete();
                $rCount++;
            });

        $tCount = 0;
        Template::onlyTrashed()
            ->where('deleted_at', '<', $before)
            ->get()
            ->each(function (Template $m) use (&$tCount): void {
                $m->forceDelete();
                $tCount++;
            });
        if ($rCount + $tCount > 0) {
            Log::info('recycle.purge', ['requests' => $rCount, 'templates' => $tCount, 'days' => $days]);
        }
        if ($this->getOutput() !== null) {
            $this->info("Done. Requests purged: {$rCount}, templates: {$tCount}.");
        }

        return self::SUCCESS;
    }
}
