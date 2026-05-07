<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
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

final class PlatformSupportTicketAttachmentController
{
    use ApiResponse;

    public function issue(Request $request, SupportTicket $ticket, PresignedUrl $presigner): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $ticket = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->whereKey($ticket->id)
            ->firstOrFail();

        $max = SupportTicketAttachmentRules::maxBytes();

        $data = $request->validate([
            'filename' => ['required', 'string', 'max:255'],
            'content_type' => ['required', 'string', Rule::in(SupportTicketAttachmentRules::MIME_TYPES)],
            'size_bytes' => ['required', 'integer', 'min:1', "max:{$max}"],
        ]);

        $orgId = (int) $ticket->organization_id;

        $key = $presigner->buildSupportTicketUploadKey(
            organizationId: $orgId,
            segment: (string) $ticket->uuid,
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
     * Multipart upload through the API (same-origin via BFF). Avoids browser→R2 CORS on presigned PUT.
     */
    public function upload(Request $request, SupportTicket $ticket, PresignedUrl $presigner): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $ticket = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->whereKey($ticket->id)
            ->firstOrFail();

        $maxKb = SupportTicketAttachmentRules::maxUploadKilobytes();

        $request->validate([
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

        $orgId = (int) $ticket->organization_id;

        $key = $presigner->buildSupportTicketUploadKey(
            organizationId: $orgId,
            segment: (string) $ticket->uuid,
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
        $this->abortUnlessCanRead($request);

        $ticket = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->whereKey($ticket->id)
            ->firstOrFail();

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

    private function abortUnlessCanRead(Request $request): void
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsRead->value),
            403,
        );
    }

    private function abortUnlessCanManage(Request $request): void
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );
    }
}
