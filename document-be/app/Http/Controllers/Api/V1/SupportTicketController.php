<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\SupportTicketMessageResource;
use App\Http\Resources\SupportTicketResource;
use App\Models\DocumentRequest;
use App\Models\SupportTicket;
use App\Services\Support\SupportTicketAttachmentService;
use App\Support\SupportTicketAttachmentRules;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class SupportTicketController
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 20)));
        $status = trim((string) $request->query('status', ''));

        $query = SupportTicket::query()
            ->with([
                'reporter:id,uuid,name,email',
                'assignee:id,uuid,name,email',
                'request:id,uuid',
                'latestMessage',
            ])
            ->where('organization_id', (int) $request->user()->organization_id);

        if ($status !== '') {
            $query->where('status', $status);
        }

        $paginator = $query
            ->orderByDesc('is_escalated')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
        $items = collect($paginator->items())->each(function (SupportTicket $ticket): void {
            $latest = $ticket->latestMessage;
            $unreadCount = $ticket->messages()
                ->withoutGlobalScope('organization')
                ->whereHas('author', static fn ($q) => $q->withoutGlobalScope('organization')->where('is_platform', true))
                ->when($ticket->tenant_last_read_at !== null, static fn ($q) => $q->where('created_at', '>', $ticket->tenant_last_read_at))
                ->count();
            $hasUnread = $latest !== null
                && (int) $latest->author_id !== (int) $ticket->reported_by_id
                && ($ticket->tenant_last_read_at === null || $latest->created_at?->gt($ticket->tenant_last_read_at));
            $ticket->setAttribute('has_unread_messages', $hasUnread);
            $ticket->setAttribute('unread_messages_count', (int) $unreadCount);
        });

        $statusCounts = SupportTicket::query()
            ->where('organization_id', (int) $request->user()->organization_id)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(fn ($v) => (int) $v)
            ->all();

        return $this->success(data: [
            'items' => SupportTicketResource::collection($items),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
                'status_counts' => $statusCounts,
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $rules = array_merge([
            'subject' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:5000'],
            'request_uuid' => ['sometimes', 'nullable', 'uuid'],
            'is_escalated' => ['sometimes', 'boolean'],
            'priority' => ['sometimes', 'string', 'in:'.implode(',', SupportTicket::PRIORITIES)],
        ], SupportTicketAttachmentRules::attachmentItemRules());

        $data = $request->validate($rules);

        if (trim((string) ($data['description'] ?? '')) === '' && empty($data['attachments'])) {
            throw ValidationException::withMessages([
                'description' => 'Provide a description or at least one attachment.',
            ]);
        }

        /** @var SupportTicketAttachmentService $attachmentService */
        $attachmentService = app(SupportTicketAttachmentService::class);
        $normalizedAttachments = [];

        if (! empty($data['attachments'])) {
            $normalizedAttachments = array_map(
                fn (array $row): array => $attachmentService->normaliseAttachmentRow($row),
                $data['attachments'],
            );
            $attachmentService->assertDraftPrefix((int) $request->user()->organization_id, $normalizedAttachments);
            $attachmentService->assertObjectsExist($normalizedAttachments);
        }

        $requestId = null;
        if (isset($data['request_uuid']) && is_string($data['request_uuid']) && $data['request_uuid'] !== '') {
            $requestId = DocumentRequest::query()
                ->where('organization_id', (int) $request->user()->organization_id)
                ->where('uuid', $data['request_uuid'])
                ->value('id');
        }

        $ticket = SupportTicket::query()->create([
            'organization_id' => (int) $request->user()->organization_id,
            'request_id' => $requestId,
            'reported_by_id' => (int) $request->user()->id,
            'subject' => trim((string) $data['subject']),
            'description' => trim((string) ($data['description'] ?? '')),
            'attachments' => $normalizedAttachments === [] ? null : $normalizedAttachments,
            'status' => SupportTicket::STATUS_NOT_STARTED,
            'priority' => (string) ($data['priority'] ?? SupportTicket::PRIORITY_MEDIUM),
            'is_escalated' => (bool) ($data['is_escalated'] ?? false),
            'meta' => ['source' => 'tenant_portal'],
            'tenant_last_read_at' => CarbonImmutable::now(),
        ]);

        $ticket->load(['reporter:id,uuid,name,email', 'assignee:id,uuid,name,email', 'request:id,uuid']);

        return $this->success(data: new SupportTicketResource($ticket), status: 201);
    }

    public function messages(Request $request, SupportTicket $ticket): JsonResponse
    {
        abort_unless((int) $ticket->organization_id === (int) $request->user()->organization_id, 404);

        $messages = $ticket->messages()
            ->with('author:id,uuid,name,email,is_platform')
            ->get();
        $ticket->forceFill([
            'tenant_last_read_at' => CarbonImmutable::now(),
        ])->save();

        return $this->success(data: [
            'items' => SupportTicketMessageResource::collection($messages),
        ]);
    }

    public function storeMessage(Request $request, SupportTicket $ticket): JsonResponse
    {
        abort_unless((int) $ticket->organization_id === (int) $request->user()->organization_id, 404);

        $rules = array_merge([
            'body' => ['nullable', 'string', 'max:5000'],
        ], SupportTicketAttachmentRules::attachmentItemRules());

        $data = $request->validate($rules);

        if (trim((string) ($data['body'] ?? '')) === '' && empty($data['attachments'])) {
            throw ValidationException::withMessages([
                'body' => 'Provide a message or at least one attachment.',
            ]);
        }

        /** @var SupportTicketAttachmentService $attachmentService */
        $attachmentService = app(SupportTicketAttachmentService::class);
        $normalizedAttachments = [];

        if (! empty($data['attachments'])) {
            $normalizedAttachments = array_map(
                fn (array $row): array => $attachmentService->normaliseAttachmentRow($row),
                $data['attachments'],
            );
            $attachmentService->assertTicketMessagePrefix($ticket, $normalizedAttachments);
            $attachmentService->assertObjectsExist($normalizedAttachments);
        }

        $message = $ticket->messages()->create([
            'organization_id' => (int) $ticket->organization_id,
            'author_id' => (int) $request->user()->id,
            'body' => trim((string) ($data['body'] ?? '')),
            'attachments' => $normalizedAttachments === [] ? null : $normalizedAttachments,
        ]);
        $ticket->forceFill([
            'tenant_last_read_at' => CarbonImmutable::now(),
        ])->save();
        $message->load('author:id,uuid,name,email,is_platform');

        return $this->success(data: new SupportTicketMessageResource($message), status: 201);
    }
}
