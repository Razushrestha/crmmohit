<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\ApiResponse;
use App\Models\SupportTicket;
use App\Services\Storage\PresignedUrl;
use App\Services\Support\SupportTicketAttachmentService;
use App\Support\SupportTicketAttachmentRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SupportTicketAttachmentController
{
    use ApiResponse;

    public function issue(Request $request, PresignedUrl $presigner): JsonResponse
    {
        $max = SupportTicketAttachmentRules::maxBytes();

        $data = $request->validate([
            'filename' => ['required', 'string', 'max:255'],
            'content_type' => ['required', 'string', Rule::in(SupportTicketAttachmentRules::MIME_TYPES)],
            'size_bytes' => ['required', 'integer', 'min:1', "max:{$max}"],
            'ticket_uuid' => ['sometimes', 'nullable', 'uuid'],
        ]);

        $orgId = (int) $request->user()->organization_id;
        $segment = 'draft';

        if (isset($data['ticket_uuid']) && is_string($data['ticket_uuid']) && $data['ticket_uuid'] !== '') {
            $ticket = SupportTicket::query()
                ->where('organization_id', $orgId)
                ->where('uuid', $data['ticket_uuid'])
                ->firstOrFail();
            $segment = (string) $ticket->uuid;
        }

        $key = $presigner->buildSupportTicketUploadKey(
            organizationId: $orgId,
            segment: $segment,
            filename: (string) $data['filename'],
        );

        $result = $presigner->issueUpload(
            key: $key,
            contentType: (string) $data['content_type'],
            maxSizeBytes: (int) $data['size_bytes'],
        );

        return $this->success(data: $result->toArray(), status: 201);
    }

    /**
     * Multipart upload through the API (same-origin). Avoids browser→R2 CORS on presigned PUT.
     */
    public function upload(Request $request, PresignedUrl $presigner): JsonResponse
    {
        $maxKb = SupportTicketAttachmentRules::maxUploadKilobytes();

        $request->validate([
            'ticket_uuid' => ['sometimes', 'nullable', 'uuid'],
            'file' => ['required', 'file', "max:{$maxKb}"],
        ]);

        $file = $request->file('file');
        if ($file === null || ! $file->isValid()) {
            throw ValidationException::withMessages([
                'file' => 'Invalid upload.',
            ]);
        }

        $safeName = basename((string) $file->getClientOriginalName()) ?: 'attachment';
        if (strlen($safeName) > 255) {
            $safeName = substr($safeName, 0, 255);
        }

        $mime = SupportTicketAttachmentRules::normalizeDetectedMime($file->getMimeType(), $safeName);
        if ($mime === null) {
            throw ValidationException::withMessages([
                'file' => 'Unsupported file type.',
            ]);
        }

        if ($file->getSize() > SupportTicketAttachmentRules::maxBytes()) {
            throw ValidationException::withMessages([
                'file' => 'File is too large.',
            ]);
        }

        $orgId = (int) $request->user()->organization_id;
        $segment = 'draft';

        $ticketUuid = $request->input('ticket_uuid');
        if (is_string($ticketUuid) && $ticketUuid !== '') {
            $ticket = SupportTicket::query()
                ->where('organization_id', $orgId)
                ->where('uuid', $ticketUuid)
                ->firstOrFail();
            $segment = (string) $ticket->uuid;
        }

        $key = $presigner->buildSupportTicketUploadKey(
            organizationId: $orgId,
            segment: $segment,
            filename: $safeName,
        );

        $bytes = file_get_contents($file->getRealPath());
        if ($bytes === false) {
            abort(422, 'Could not read uploaded file.');
        }

        if (! Storage::disk('r2')->put($key, $bytes)) {
            abort(503, 'Storage write failed.');
        }

        return $this->success(data: [
            'storage_path' => $key,
            'filename' => $safeName,
            'mime_type' => $mime,
            'size_bytes' => $file->getSize(),
        ], status: 201);
    }

    public function download(Request $request, SupportTicket $ticket, SupportTicketAttachmentService $attachments): JsonResponse
    {
        abort_unless((int) $ticket->organization_id === (int) $request->user()->organization_id, 404);

        $storagePath = $request->validate([
            'storage_path' => ['required', 'string', 'max:512'],
        ])['storage_path'];

        $allowed = $attachments->collectIndexedPaths($ticket);

        if (! in_array($storagePath, $allowed, true)) {
            abort(404);
        }

        $filename = $attachments->filenameForPath($ticket, $storagePath);
        $mimeGuess = null;

        foreach ($ticket->attachments ?? [] as $row) {
            if (($row['storage_path'] ?? '') === $storagePath) {
                $mimeGuess = $row['mime_type'] ?? null;

                break;
            }
        }

        if ($mimeGuess === null) {
            foreach ($ticket->messages()->withoutGlobalScope('organization')->cursor() as $message) {
                foreach ($message->attachments ?? [] as $row) {
                    if (($row['storage_path'] ?? '') === $storagePath) {
                        $mimeGuess = $row['mime_type'] ?? null;

                        break 2;
                    }
                }
            }
        }

        $inline = is_string($mimeGuess) && str_starts_with($mimeGuess, 'image/');

        $presigner = app(PresignedUrl::class);
        $result = $presigner->issueDownload($storagePath, 300, $filename, inline: $inline);

        return $this->success(data: [
            'url' => $result->url,
            'method' => $result->method,
            'expires_at' => $result->expiresAt->format(\DateTimeInterface::ATOM),
            'storage_path' => $result->storagePath,
        ]);
    }
}
