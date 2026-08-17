<?php

namespace App\Services\Support;

use App\Models\SupportTicket;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Validation\ValidationException;

final class SupportTicketAttachmentService
{
    public function __construct(private readonly FilesystemFactory $filesystems) {}

    /**
     * @param  list<array{storage_path: string, filename?: string, mime_type?: string, size_bytes?: int}>  $attachments
     */
    public function assertObjectsExist(array $attachments): void
    {
        $disk = $this->filesystems->disk('r2');

        foreach ($attachments as $a) {
            if (! $disk->exists($a['storage_path'])) {
                throw ValidationException::withMessages([
                    'attachments' => 'One or more uploaded files were not found in storage. Please re-upload.',
                ]);
            }
        }
    }

    /**
     * @param  list<array{storage_path: string}>  $attachments
     */
    public function assertDraftPrefix(int $organizationId, array $attachments): void
    {
        $prefix = sprintf('org-%d/support-tickets/draft/', $organizationId);

        foreach ($attachments as $a) {
            if (! str_starts_with($a['storage_path'], $prefix)) {
                throw ValidationException::withMessages([
                    'attachments' => 'Invalid attachment path for new ticket.',
                ]);
            }
        }
    }

    /**
     * @param  list<array{storage_path: string}>  $attachments
     */
    public function assertTicketMessagePrefix(SupportTicket $ticket, array $attachments): void
    {
        $prefix = sprintf(
            'org-%d/support-tickets/%s/',
            (int) $ticket->organization_id,
            (string) $ticket->uuid,
        );

        foreach ($attachments as $a) {
            if (! str_starts_with($a['storage_path'], $prefix)) {
                throw ValidationException::withMessages([
                    'attachments' => 'Invalid attachment path for this ticket.',
                ]);
            }
        }
    }

    /**
     * Paths referenced on the ticket or any of its messages (for authorising download).
     *
     * @return list<string>
     */
    public function collectIndexedPaths(SupportTicket $ticket): array
    {
        $paths = [];

        foreach ($ticket->attachments ?? [] as $row) {
            if (! empty($row['storage_path'])) {
                $paths[] = (string) $row['storage_path'];
            }
        }

        foreach ($ticket->messages()->withoutGlobalScope('organization')->cursor() as $message) {
            foreach ($message->attachments ?? [] as $row) {
                if (! empty($row['storage_path'])) {
                    $paths[] = (string) $row['storage_path'];
                }
            }
        }

        return array_values(array_unique($paths));
    }

    /**
     * Filename for Content-Disposition when downloading, if stored on the attachment row.
     */
    public function filenameForPath(SupportTicket $ticket, string $storagePath): string
    {
        foreach ($ticket->attachments ?? [] as $row) {
            if (($row['storage_path'] ?? '') === $storagePath && ! empty($row['filename'])) {
                return (string) $row['filename'];
            }
        }

        foreach ($ticket->messages()->withoutGlobalScope('organization')->cursor() as $message) {
            foreach ($message->attachments ?? [] as $row) {
                if (($row['storage_path'] ?? '') === $storagePath && ! empty($row['filename'])) {
                    return (string) $row['filename'];
                }
            }
        }

        return basename($storagePath);
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array{storage_path: string, filename: string, mime_type: string, size_bytes: int}
     */
    public function normaliseAttachmentRow(array $row): array
    {
        return [
            'storage_path' => (string) $row['storage_path'],
            'filename' => (string) $row['filename'],
            'mime_type' => (string) $row['mime_type'],
            'size_bytes' => (int) $row['size_bytes'],
        ];
    }
}
