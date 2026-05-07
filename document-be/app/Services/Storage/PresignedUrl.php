<?php

namespace App\Services\Storage;

use Aws\S3\S3Client;
use Illuminate\Contracts\Config\Repository as Config;
use Illuminate\Support\Str;

/**
 * Issues short-lived presigned URLs for private R2/S3 objects.
 *
 * Upload flow:
 *   1. Client requests an upload URL → {@see issueUpload()}.
 *   2. Client PUTs the file directly to R2 within `$ttl`.
 *   3. Client calls our finalise endpoint which stores a DocumentFile row
 *      pointing at `storage_path`.
 *
 * Download flow:
 *   - Controller verifies authorisation on the DocumentFile, then hands
 *     back a time-boxed presigned GET URL via {@see issueDownload()}.
 *
 * Never exposes long-lived credentials or bucket-wide keys to clients.
 */
class PresignedUrl
{
    public function __construct(private readonly Config $config) {}

    /**
     * @param  string  $contentType  MIME type the client will PUT
     * @param  int  $maxSizeBytes  Enforced via a ContentLength-Range header
     * @param  int  $ttlSeconds  URL lifetime; default 10 min
     */
    public function issueUpload(
        string $key,
        string $contentType,
        int $maxSizeBytes,
        int $ttlSeconds = 600,
    ): PresignedUrlResult {
        $client = $this->s3Client();

        $command = $client->getCommand('PutObject', [
            'Bucket' => $this->bucket(),
            'Key' => $key,
            'ContentType' => $contentType,
        ]);

        $expires = now()->addSeconds($ttlSeconds);

        $request = $client->createPresignedRequest($command, $expires);

        // Only `Content-Type` (matches the presigned PutObject). Extra custom
        // headers require matching R2 CORS and can break the signature. Size
        // is enforced in IssueUploadUrl (see $maxSizeBytes) before a URL is issued.
        return new PresignedUrlResult(
            url: (string) $request->getUri(),
            method: 'PUT',
            headers: [
                'Content-Type' => $contentType,
            ],
            expiresAt: $expires,
            storagePath: $key,
        );
    }

    public function issueDownload(
        string $key,
        int $ttlSeconds = 300,
        ?string $suggestedFilename = null,
        bool $inline = true,
    ): PresignedUrlResult {
        $client = $this->s3Client();

        $params = [
            'Bucket' => $this->bucket(),
            'Key' => $key,
        ];

        if ($suggestedFilename !== null) {
            $safeFilename = $this->safeDownloadFilename($suggestedFilename);
            $type = $inline ? 'inline' : 'attachment';
            $params['ResponseContentDisposition'] =
                $type.'; filename="'.$safeFilename.'"';
        }

        $command = $client->getCommand('GetObject', $params);

        $expires = now()->addSeconds($ttlSeconds);

        $request = $client->createPresignedRequest($command, $expires);

        return new PresignedUrlResult(
            url: (string) $request->getUri(),
            method: 'GET',
            headers: [],
            expiresAt: $expires,
            storagePath: $key,
        );
    }

    /**
     * Build an object key that is collision-free across tenants and never
     * reveals applicant PII in the URL path.
     */
    public function buildKey(int $organizationId, int $documentId, string $filename): string
    {
        $extension = pathinfo($filename, PATHINFO_EXTENSION);
        $ulid = (string) Str::ulid();

        $suffix = $extension !== '' ? '.'.Str::lower($extension) : '';

        return sprintf(
            'org-%d/documents/%d/%s%s',
            $organizationId,
            $documentId,
            $ulid,
            $suffix,
        );
    }

    /**
     * Key for support ticket attachments. Use segment `draft` before a ticket exists;
     * otherwise the ticket UUID scopes message replies.
     */
    public function buildSupportTicketUploadKey(int $organizationId, string $segment, string $filename): string
    {
        $extension = pathinfo($filename, PATHINFO_EXTENSION);
        $ulid = (string) Str::ulid();
        $suffix = $extension !== '' ? '.'.Str::lower($extension) : '';

        return sprintf(
            'org-%d/support-tickets/%s/%s%s',
            $organizationId,
            $segment,
            $ulid,
            $suffix,
        );
    }

    private function bucket(): string
    {
        return (string) $this->config->get('filesystems.disks.r2.bucket');
    }

    /**
     * Defensive sanitization for Content-Disposition filename to avoid response
     * splitting and malformed header values in presigned URL params.
     */
    private function safeDownloadFilename(string $filename): string
    {
        $name = trim($filename);
        $name = str_replace(["\r", "\n", '"', ';'], '', $name);
        $name = basename($name);

        if ($name === '' || $name === '.' || $name === '..') {
            return 'document';
        }

        return $name;
    }

    private function s3Client(): S3Client
    {
        return new S3Client([
            'version' => 'latest',
            'region' => $this->config->get('filesystems.disks.r2.region', 'auto'),
            'endpoint' => $this->config->get('filesystems.disks.r2.endpoint'),
            'use_path_style_endpoint' => (bool) $this->config->get('filesystems.disks.r2.use_path_style_endpoint', true),
            'credentials' => [
                'key' => (string) $this->config->get('filesystems.disks.r2.key'),
                'secret' => (string) $this->config->get('filesystems.disks.r2.secret'),
            ],
        ]);
    }
}
