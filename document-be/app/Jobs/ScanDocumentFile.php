<?php

namespace App\Jobs;

use App\Contracts\VirusScan\VirusScanResult;
use App\Contracts\VirusScan\VirusScanner;
use App\Models\DocumentFile;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Throwable;

class ScanDocumentFile implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public function __construct(
        public int $documentFileId,
    ) {
        $this->onQueue('default');
    }

    public function handle(VirusScanner $scanner): void
    {
        $file = DocumentFile::query()->find($this->documentFileId);
        if ($file === null) {
            return;
        }

        try {
            $result = $scanner->scan($file);
        } catch (Throwable $e) {
            Log::error('virus_scan.unhandled', [
                'file_id' => $file->id,
                'exception' => $e->getMessage(),
            ]);
            $file->update([
                'virus_scan_status' => DocumentFile::VIRUS_SCAN_ERROR,
                'virus_scan_result' => ['message' => $e->getMessage()],
                'scanned_at' => now(),
            ]);

            return;
        }

        $status = match (true) {
            $result->isInfected() => DocumentFile::VIRUS_SCAN_INFECTED,
            $result->status === VirusScanResult::STATUS_CLEAN => DocumentFile::VIRUS_SCAN_CLEAN,
            default => DocumentFile::VIRUS_SCAN_ERROR,
        };

        $file->update([
            'virus_scan_status' => $status,
            'virus_scan_result' => $result->details,
            'scanned_at' => now(),
        ]);
    }
}
