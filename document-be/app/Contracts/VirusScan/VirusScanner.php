<?php

namespace App\Contracts\VirusScan;

use App\Models\DocumentFile;

interface VirusScanner
{
    /**
     * Scans the object referenced by the document file. Implementations
     * stream from the configured R2 (or S3) disk; callers must not assume
     * a local file path.
     */
    public function scan(DocumentFile $file): VirusScanResult;
}
