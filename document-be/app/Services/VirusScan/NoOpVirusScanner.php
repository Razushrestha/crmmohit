<?php

namespace App\Services\VirusScan;

use App\Contracts\VirusScan\VirusScanResult;
use App\Contracts\VirusScan\VirusScanner;
use App\Models\DocumentFile;

/**
 * Development / default driver: marks every object as clean without
 * touching the bytes. Production should switch to {@see ClamscanVirusScanner}.
 */
final class NoOpVirusScanner implements VirusScanner
{
    public function scan(DocumentFile $file): VirusScanResult
    {
        return new VirusScanResult(
            VirusScanResult::STATUS_CLEAN,
            ['engine' => 'no-op'],
        );
    }
}
