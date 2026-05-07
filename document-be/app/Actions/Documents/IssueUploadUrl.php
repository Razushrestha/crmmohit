<?php

namespace App\Actions\Documents;

use App\Actions\Action;
use App\Models\Document;
use App\Models\User;
use App\Services\Storage\PresignedUrl;
use App\Services\Storage\PresignedUrlResult;

/**
 * Issues a short-lived presigned PUT URL for the given document.
 *
 * The key we generate is bound to org → document so a client can't
 * overwrite another document's key by guessing. Virus scanning and
 * finalisation happen after the client PUTs the file and calls
 * `RegisterUploadedFile`.
 */
class IssueUploadUrl extends Action
{
    public function __construct(private readonly PresignedUrl $presigner) {}

    public function execute(
        ?User $actor,
        Document $document,
        string $filename,
        string $contentType,
        int $sizeBytes,
    ): PresignedUrlResult {
        $key = $this->presigner->buildKey(
            organizationId: $document->request->organization_id,
            documentId: $document->id,
            filename: $filename,
        );

        return $this->presigner->issueUpload(
            key: $key,
            contentType: $contentType,
            maxSizeBytes: $sizeBytes,
        );
    }
}
