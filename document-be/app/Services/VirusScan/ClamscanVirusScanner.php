<?php

namespace App\Services\VirusScan;

use App\Contracts\VirusScan\VirusScanResult;
use App\Contracts\VirusScan\VirusScanner;
use App\Models\DocumentFile;
use Illuminate\Contracts\Config\Repository as ConfigRepository;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Process;
use Throwable;

/**
 * Runs the `clamscan` CLI against a temp copy of the object. Requires
 * ClamAV installed on the worker host and `clamscan` on PATH (or set
 * `VIRUS_SCAN_CLAMSCAN_PATH`).
 */
final class ClamscanVirusScanner implements VirusScanner
{
    public function __construct(
        private readonly FilesystemFactory $filesystems,
        private readonly ConfigRepository $config,
    ) {}

    public function scan(DocumentFile $file): VirusScanResult
    {
        $disk = $this->filesystems->disk($file->storage_disk);
        if (! $disk->exists($file->storage_path)) {
            return new VirusScanResult(
                VirusScanResult::STATUS_ERROR,
                ['message' => 'Object missing in storage'],
            );
        }

        $tmp = tempnam(sys_get_temp_dir(), 'sdv_');
        if ($tmp === false) {
            return new VirusScanResult(
                VirusScanResult::STATUS_ERROR,
                ['message' => 'Could not create temp file'],
            );
        }

        try {
            $stream = $disk->readStream($file->storage_path);
            if (! is_resource($stream)) {
                @unlink($tmp);

                return new VirusScanResult(
                    VirusScanResult::STATUS_ERROR,
                    ['message' => 'Could not read object stream'],
                );
            }
            $out = fopen($tmp, 'w+b');
            if ($out === false) {
                fclose($stream);
                @unlink($tmp);

                return new VirusScanResult(
                    VirusScanResult::STATUS_ERROR,
                    ['message' => 'Could not open temp for write'],
                );
            }
            stream_copy_to_stream($stream, $out);
            fclose($stream);
            fclose($out);
        } catch (Throwable $e) {
            @unlink($tmp);
            Log::error('virus_scan.read_failed', [
                'file_id' => $file->id,
                'exception' => $e->getMessage(),
            ]);

            return new VirusScanResult(
                VirusScanResult::STATUS_ERROR,
                ['message' => $e->getMessage()],
            );
        }

        $binary = (string) $this->config->get('virus.clamscan.path', 'clamscan');
        $process = new Process([$binary, '--no-summary', $tmp], timeout: 120);
        try {
            $process->run();
        } catch (Throwable $e) {
            @unlink($tmp);
            Log::error('virus_scan.clamscan_exec_failed', [
                'file_id' => $file->id,
                'exception' => $e->getMessage(),
            ]);

            return new VirusScanResult(
                VirusScanResult::STATUS_ERROR,
                ['message' => 'clamscan failed to run'],
            );
        }

        $exit = $process->getExitCode();
        $stdout = $process->getOutput();
        @unlink($tmp);

        if ($exit === 0) {
            return new VirusScanResult(
                VirusScanResult::STATUS_CLEAN,
                ['engine' => 'clamscan', 'output' => $stdout],
            );
        }
        if ($exit === 1) {
            return new VirusScanResult(
                VirusScanResult::STATUS_INFECTED,
                ['engine' => 'clamscan', 'output' => $stdout],
            );
        }

        return new VirusScanResult(
            VirusScanResult::STATUS_ERROR,
            [
                'engine' => 'clamscan',
                'exit' => $exit,
                'stderr' => $process->getErrorOutput(),
                'stdout' => $stdout,
            ],
        );
    }
}
