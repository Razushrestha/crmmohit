<?php

namespace App\Services\Documents;

use App\Models\DocumentFile;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class OcrTextExtractor
{
    public function __construct(private readonly FilesystemFactory $filesystems) {}

    public function extract(DocumentFile $file): string
    {
        $disk = $this->filesystems->disk($file->storage_disk);
        $blob = $disk->get($file->storage_path);
        if (! is_string($blob) || $blob === '') {
            throw new RuntimeException('Could not read file content for OCR processing.');
        }

        $ext = strtolower(pathinfo($file->filename, PATHINFO_EXTENSION));
        $tmpIn = tempnam(sys_get_temp_dir(), 'ocr-in-');
        if ($tmpIn === false) {
            throw new RuntimeException('Failed to allocate temp file for OCR input.');
        }
        file_put_contents($tmpIn, $blob);

        try {
            if ($ext === 'pdf') {
                return $this->extractFromPdf($tmpIn);
            }

            return $this->extractFromImage($tmpIn);
        } finally {
            @unlink($tmpIn);
        }
    }

    private function extractFromPdf(string $inputPath): string
    {
        $tmpOut = tempnam(sys_get_temp_dir(), 'ocr-pdf-out-');
        if ($tmpOut === false) {
            throw new RuntimeException('Failed to allocate temp output file.');
        }

        try {
            $cmd = 'pdftotext '.escapeshellarg($inputPath).' '.escapeshellarg($tmpOut);
            @exec($cmd, $output, $code);
            if ($code !== 0) {
                throw new RuntimeException('pdftotext failed for OCR extraction.');
            }
            $text = @file_get_contents($tmpOut);

            return is_string($text) ? trim($text) : '';
        } finally {
            @unlink($tmpOut);
        }
    }

    private function extractFromImage(string $inputPath): string
    {
        $base = tempnam(sys_get_temp_dir(), 'ocr-img-out-');
        if ($base === false) {
            throw new RuntimeException('Failed to allocate image OCR temp output.');
        }
        @unlink($base);

        $cmd = 'tesseract '.escapeshellarg($inputPath).' '.escapeshellarg($base).' -l eng';
        @exec($cmd, $output, $code);
        $txtPath = $base.'.txt';
        try {
            if ($code !== 0) {
                throw new RuntimeException('tesseract failed for image OCR extraction.');
            }
            $text = @file_get_contents($txtPath);

            return is_string($text) ? trim($text) : '';
        } catch (\Throwable $e) {
            Log::warning('ocr.image_failed', ['error' => $e->getMessage()]);
            throw $e;
        } finally {
            @unlink($txtPath);
        }
    }
}
