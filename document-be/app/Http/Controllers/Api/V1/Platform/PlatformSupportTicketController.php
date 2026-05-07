<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
use App\Events\SupportTicketCompleted;
use App\Events\SupportTicketRepliedByPlatform;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\SupportTicketMessageResource;
use App\Http\Resources\SupportTicketResource;
use App\Models\SupportTicket;
use App\Services\Support\SupportTicketAttachmentService;
use App\Support\SupportTicketAttachmentRules;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

final class PlatformSupportTicketController
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $this->abortUnlessCanRead($request);

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));
        $status = trim((string) $request->query('status', ''));
        $q = trim((string) $request->query('q', ''));
        $escalatedOnly = filter_var($request->query('escalated', false), FILTER_VALIDATE_BOOL);

        $query = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->with([
                'organization:id,uuid,name',
                'reporter:id,uuid,name,email',
                'assignee:id,uuid,name,email',
                'request:id,uuid',
                'latestMessage',
            ]);

        if ($status !== '') {
            $query->where('status', $status);
        }
        if ($escalatedOnly) {
            $query->where('is_escalated', true);
        }
        if ($q !== '') {
            $needle = '%'.addcslashes($q, '%_\\').'%';
            $query->where(function ($scope) use ($needle): void {
                $scope->where('subject', 'like', $needle)
                    ->orWhere('description', 'like', $needle)
                    ->orWhereHas('organization', static fn ($org) => $org->where('name', 'like', $needle))
                    ->orWhereHas(
                        'request',
                        static fn ($req) => $req
                            ->where('uuid', 'like', $needle)
                            ->orWhere('primary_applicant_name', 'like', $needle)
                            ->orWhere('template_name', 'like', $needle),
                    );
            });
        }

        $paginator = $query
            ->orderByDesc('is_escalated')
            ->orderByDesc('updated_at')
            ->paginate($perPage)
            ->withQueryString();
        $items = collect($paginator->items())->each(function (SupportTicket $ticket): void {
            $latest = $ticket->latestMessage;
            $hasUnreadNewTicket = $latest === null
                && ($ticket->platform_last_read_at === null || $ticket->created_at?->gt($ticket->platform_last_read_at));
            $hasUnreadTenantReply = $latest !== null
                && (int) $latest->author_id === (int) $ticket->reported_by_id
                && ($ticket->platform_last_read_at === null || $latest->created_at?->gt($ticket->platform_last_read_at));
            $unreadRepliesCount = $ticket->messages()
                ->withoutGlobalScope('organization')
                ->whereHas('author', static fn ($q) => $q->withoutGlobalScope('organization')->where('is_platform', false))
                ->when($ticket->platform_last_read_at !== null, static fn ($q) => $q->where('created_at', '>', $ticket->platform_last_read_at))
                ->count();
            $totalUnreadCount = $unreadRepliesCount + ($hasUnreadNewTicket ? 1 : 0);
            $ticket->setAttribute('has_unread_messages', $totalUnreadCount > 0);
            $ticket->setAttribute('unread_messages_count', (int) $totalUnreadCount);
        });

        $statusCounts = SupportTicket::query()
            ->withoutGlobalScope('organization')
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

    public function update(Request $request, SupportTicket $ticket): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $data = $request->validate([
            'status' => ['required', 'string', 'in:'.implode(',', SupportTicket::STATUSES)],
            'resolution_note' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'assigned_to_uuid' => ['sometimes', 'nullable', 'uuid'],
        ]);
        $previousStatus = (string) $ticket->status;

        $assignedToId = null;
        if (array_key_exists('assigned_to_uuid', $data) && is_string($data['assigned_to_uuid']) && $data['assigned_to_uuid'] !== '') {
            $assignedToId = \App\Models\User::query()
                ->withoutGlobalScope('organization')
                ->where('uuid', $data['assigned_to_uuid'])
                ->where('is_platform', true)
                ->value('id');
        } elseif (! array_key_exists('assigned_to_uuid', $data)) {
            $assignedToId = $ticket->assigned_to_id;
        }

        $ticket->update([
            'status' => (string) $data['status'],
            'resolution_note' => $data['resolution_note'] ?? $ticket->resolution_note,
            'assigned_to_id' => $assignedToId,
        ]);

        if ($previousStatus !== SupportTicket::STATUS_COMPLETED && $ticket->status === SupportTicket::STATUS_COMPLETED) {
            SupportTicketCompleted::dispatch($ticket->fresh(['organization', 'reporter']));
        }

        $ticket->load([
            'organization:id,uuid,name',
            'reporter:id,uuid,name,email',
            'assignee:id,uuid,name,email',
            'request:id,uuid',
        ]);

        return $this->success(data: new SupportTicketResource($ticket));
    }

    public function messages(Request $request, SupportTicket $ticket): JsonResponse
    {
        $this->abortUnlessCanRead($request);

        $ticket = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->whereKey($ticket->id)
            ->firstOrFail();

        $messages = $ticket->messages()
            ->withoutGlobalScope('organization')
            ->with('author:id,uuid,name,email,is_platform')
            ->get();
        $ticket->forceFill([
            'platform_last_read_at' => CarbonImmutable::now(),
        ])->save();

        return $this->success(data: [
            'items' => SupportTicketMessageResource::collection($messages),
        ]);
    }

    public function storeMessage(Request $request, SupportTicket $ticket): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $ticket = SupportTicket::query()
            ->withoutGlobalScope('organization')
            ->whereKey($ticket->id)
            ->firstOrFail();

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
            'platform_last_read_at' => CarbonImmutable::now(),
        ])->save();
        $message->load('author:id,uuid,name,email,is_platform');
        SupportTicketRepliedByPlatform::dispatch($ticket, $message);

        return $this->success(data: new SupportTicketMessageResource($message), status: 201);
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
