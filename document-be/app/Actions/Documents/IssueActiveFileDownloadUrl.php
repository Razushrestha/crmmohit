<?php

namespace App\Actions\Documents;

use App\Actions\Action;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Services\Documents\DownloadFilenameBuilder;
use App\Services\Storage\PresignedUrl;
use App\Services\Storage\PresignedUrlResult;
use RuntimeException;

/**
 * Mint a time-limited GET URL for the document's current active file (R2/S3).
 * Used for “View in browser / open” from broker UI and the applicant portal.
 */
class IssueActiveFileDownloadUrl extends Action
{
    public function __construct(
        private readonly PresignedUrl $presignedUrl,
        private readonly DownloadFilenameBuilder $filenameBuilder,
    ) {}

    public function execute(
        Document $document,
        int $ttlSeconds = 300,
        bool $inline = true,
    ): PresignedUrlResult
    {
        $file = $document->activeFile;
        if (! $file instanceof DocumentFile) {
            throw new RuntimeException('No active file to download for this document.');
        }

        if ($file->virus_scan_status === DocumentFile::VIRUS_SCAN_INFECTED) {
            throw new RuntimeException('This file was blocked (malware scan).');
        }
        if (! $inline && $document->status !== Document::STATUS_APPROVED) {
            throw new RuntimeException('Download is available only after this document is approved.');
        }

        $downloadName = $this->filenameBuilder->build($document, $file);

        return $this->presignedUrl->issueDownload(
            $file->storage_path,
            $ttlSeconds,
            $downloadName,
            $inline,
        );
    }
}
