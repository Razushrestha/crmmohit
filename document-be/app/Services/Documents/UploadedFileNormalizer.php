<?php

namespace App\Services\Documents;

use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Normalizes uploaded files so stored artifacts are consistent.
 *
 * Rules:
 * - Existing PDFs are preserved.
 * - Image uploads are converted to PDF before final persistence metadata is saved.
 */
class UploadedFileNormalizer
{
    public function __construct(private readonly FilesystemFactory $filesystems) {}

    /**
     * @return array{storage_path:string,filename:string,mime_type:string,size_bytes:int}
     */
    public function normalize(
        string $storagePath,
        string $filename,
        string $mimeType,
        int $sizeBytes,
    ): array {
        if ($this->isPdf($mimeType, $filename)) {
            return [
                'storage_path' => $storagePath,
                'filename' => $filename,
                'mime_type' => 'application/pdf',
                'size_bytes' => $sizeBytes,
            ];
        }

        if (! $this->isImage($mimeType, $filename)) {
            return [
                'storage_path' => $storagePath,
                'filename' => $filename,
                'mime_type' => $mimeType,
                'size_bytes' => $sizeBytes,
            ];
        }

        if (! class_exists(\Imagick::class)) {
            Log::warning('Imagick unavailable; preserving uploaded image without PDF conversion.', [
                'storage_path' => $storagePath,
                'filename' => $filename,
                'mime_type' => $mimeType,
            ]);

            return [
                'storage_path' => $storagePath,
                'filename' => $filename,
                'mime_type' => $mimeType,
                'size_bytes' => $sizeBytes,
            ];
        }

        $disk = $this->filesystems->disk('r2');
        $blob = $disk->get($storagePath);
        if (! is_string($blob) || $blob === '') {
            throw new RuntimeException('Uploaded image could not be read for PDF conversion.');
        }

        $imagick = new \Imagick;
        $imagick->readImageBlob($blob);
        $imagick->setImageOrientation(\Imagick::ORIENTATION_TOPLEFT);
        $imagick->setImageCompressionQuality(90);
        $imagick->setImageFormat('pdf');
        $pdfBlob = $imagick->getImagesBlob();
        $imagick->clear();
        $imagick->destroy();

        if (! is_string($pdfBlob) || $pdfBlob === '') {
            throw new RuntimeException('Failed to convert uploaded image to PDF.');
        }

        $pdfFilename = $this->pdfFilename($filename);
        $pdfPath = $this->pdfPath($storagePath, $pdfFilename);
        $disk->put($pdfPath, $pdfBlob, ['ContentType' => 'application/pdf']);

        return [
            'storage_path' => $pdfPath,
            'filename' => $pdfFilename,
            'mime_type' => 'application/pdf',
            'size_bytes' => strlen($pdfBlob),
        ];
    }

    private function isPdf(string $mimeType, string $filename): bool
    {
        return $mimeType === 'application/pdf' || Str::endsWith(Str::lower($filename), '.pdf');
    }

    private function isImage(string $mimeType, string $filename): bool
    {
        if (Str::startsWith($mimeType, 'image/')) {
            return true;
        }

        $name = Str::lower($filename);

        return Str::endsWith($name, ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']);
    }

    private function pdfFilename(string $filename): string
    {
        $base = pathinfo($filename, PATHINFO_FILENAME);
        $safeBase = trim((string) preg_replace('/[^A-Za-z0-9._ -]/', '_', (string) $base));

        return ($safeBase !== '' ? $safeBase : 'document').'.pdf';
    }

    private function pdfPath(string $storagePath, string $pdfFilename): string
    {
        $dir = trim(pathinfo($storagePath, PATHINFO_DIRNAME), '.');

        return ($dir !== '' ? "{$dir}/" : '').'normalized/'.Str::uuid().'-'.$pdfFilename;
    }
}
