<?php

namespace App\Support;

use Illuminate\Validation\Rule;

/**
 * MIME + size limits for support ticket file attachments (tenant + platform).
 */
final class SupportTicketAttachmentRules
{
    /** @var list<string> */
    public const MIME_TYPES = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];

    public static function maxBytes(): int
    {
        $mb = max(1, (int) config('smartdocs.uploads.max_size_mb', 20));

        return $mb * 1024 * 1024;
    }

    public static function maxUploadKilobytes(): int
    {
        return (int) ceil(self::maxBytes() / 1024);
    }

    /**
     * Resolve an allowed MIME from detector output plus extension fallback (e.g. octet-stream + .pdf).
     */
    public static function normalizeDetectedMime(?string $detectedMime, string $filename): ?string
    {
        $mime = strtolower(trim((string) $detectedMime));
        $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));

        /** @var array<string, string> */
        $extensionFallback = [
            'pdf' => 'application/pdf',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'webp' => 'image/webp',
            'gif' => 'image/gif',
            'doc' => 'application/msword',
            'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];

        if (($mime === '' || $mime === 'application/octet-stream') && isset($extensionFallback[$ext])) {
            $mime = $extensionFallback[$ext];
        }

        return in_array($mime, self::MIME_TYPES, true) ? $mime : null;
    }

    /**
     * @return array<string, mixed>
     */
    public static function attachmentItemRules(string $prefix = 'attachments'): array
    {
        return [
            "{$prefix}" => ['sometimes', 'array', 'max:10'],
            "{$prefix}.*.storage_path" => ['required', 'string', 'max:512'],
            "{$prefix}.*.filename" => ['required', 'string', 'max:255'],
            "{$prefix}.*.mime_type" => ['required', 'string', Rule::in(self::MIME_TYPES)],
            "{$prefix}.*.size_bytes" => ['required', 'integer', 'min:1', 'max:'.self::maxBytes()],
        ];
    }
}
