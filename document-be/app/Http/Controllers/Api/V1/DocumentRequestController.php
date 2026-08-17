<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Requests\BulkTransitionRequests;
use App\Actions\Requests\CreateRequest;
use App\Actions\Requests\AddAdditionalRequestDocument;
use App\Actions\Requests\PatchDocumentRequestDetails;
use App\Actions\Requests\SendRequestReminder;
use App\Actions\Requests\ResendRequestInvitation;
use App\Actions\Requests\TransitionRequestState;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Requests\BulkTransitionRequestRequest;
use App\Http\Requests\Api\Requests\SendRequestReminderRequest;
use App\Http\Requests\Api\Requests\StoreRequestRequest;
use App\Http\Requests\Api\Requests\StoreAdditionalRequestDocumentRequest;
use App\Http\Requests\Api\Requests\TransitionRequestRequest;
use App\Http\Requests\Api\Requests\UpdateDocumentRequestRequest;
use App\Http\Requests\Api\Requests\UpdateRequestRemindersRequest;
use App\Http\Resources\DocumentRequestResource;
use App\Http\Resources\DocumentResource;
use App\Models\Comment;
use App\Models\DocumentRequest;
use App\Models\Template;
use App\Models\User;
use App\Services\Portal\PortalTokenService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use InvalidArgumentException;
use Spatie\ModelStates\Exceptions\TransitionNotFound;

/**
 * Internal document request lifecycle endpoints.
 *
 * A request is tenant-scoped (BelongsToOrganization) and routed by UUID.
 * State transitions go through a dedicated endpoint so the client can't
 * accidentally change state via an UPDATE.
 */
class DocumentRequestController
{
    use ApiResponse;

    public function __construct(
        private readonly CreateRequest $createAction,
        private readonly AddAdditionalRequestDocument $addAdditionalRequestDocument,
        private readonly TransitionRequestState $transitionAction,
        private readonly BulkTransitionRequests $bulkTransitionAction,
        private readonly ResendRequestInvitation $resendInvitationAction,
        private readonly SendRequestReminder $sendReminderAction,
        private readonly PortalTokenService $portalTokens,
        private readonly PatchDocumentRequestDetails $patchDocumentRequestDetails,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $request->user()->can('viewAny', DocumentRequest::class) ?: abort(403);

        $documentColumns = [
            'id', 'uuid', 'request_id', 'name', 'category', 'description',
            'is_required', 'applies_to_primary', 'applies_to_secondary',
            'accepted_formats', 'max_size_mb', 'position', 'status', 'reject_reason',
            'approved_at', 'rejected_at', 'created_at',
        ];

        $query = DocumentRequest::query()
            ->with([
                'assignedBroker' => static fn ($q) => $q->select('id', 'uuid', 'name', 'email', 'organization_id'),
                'creator' => static fn ($q) => $q->select('id', 'uuid', 'name', 'organization_id'),
                'template' => static fn ($q) => $q->select('id', 'uuid'),
                'documents' => static function ($q) use ($documentColumns): void {
                    $q->select($documentColumns)->with('activeFile');
                },
            ]);

        if ($state = $request->query('state')) {
            $query->where('state', $state);
        }

        if ($broker = $request->query('broker')) {
            // Accept broker UUID and translate to internal id.
            $brokerId = User::where('uuid', $broker)->value('id');
            if ($brokerId !== null) {
                $query->where('assigned_broker_id', $brokerId);
            }
        }

        if ($search = $request->query('q')) {
            $query->where(function ($q) use ($search): void {
                $q->where('primary_applicant_name', 'like', "%{$search}%")
                    ->orWhere('primary_applicant_email', 'like', "%{$search}%")
                    ->orWhere('template_name', 'like', "%{$search}%");
            });
        }

        $rangeDays = $this->resolveRangeDays($request->query('range'));
        if ($rangeDays !== null) {
            $query->where('created_at', '>=', now()->subDays($rangeDays)->startOfDay());
        }

        $query->withCount([
            'comments as portal_message_count' => static function ($q): void {
                $q->where('kind', Comment::KIND_PORTAL)
                    ->where(static function ($nested): void {
                        $nested->whereNull('requests.portal_messages_read_at')
                            ->orWhereColumn('comments.created_at', '>', 'requests.portal_messages_read_at');
                    });
            },
        ]);

        $requests = $query
            ->orderByDesc('created_at')
            ->paginate(min((int) $request->query('per_page', 25), 100));

        return $this->success(data: [
            'items' => DocumentRequestResource::collection($requests->items()),
            'meta' => [
                'current_page' => $requests->currentPage(),
                'last_page' => $requests->lastPage(),
                'total' => $requests->total(),
                'per_page' => $requests->perPage(),
            ],
        ]);
    }

    public function show(DocumentRequest $request): JsonResponse
    {
        auth()->user()->can('view', $request) ?: abort(403);

        $request->load(['assignedBroker', 'creator', 'documents.activeFile', 'comments.author']);
        $request->loadCount([
            'comments as portal_message_count' => static function ($q): void {
                $q->where('kind', Comment::KIND_PORTAL)
                    ->where(static function ($nested): void {
                        $nested->whereNull('requests.portal_messages_read_at')
                            ->orWhereColumn('comments.created_at', '>', 'requests.portal_messages_read_at');
                    });
            },
        ]);

        return $this->success(data: new DocumentRequestResource($request));
    }

    public function update(UpdateDocumentRequestRequest $httpRequest, DocumentRequest $request): JsonResponse
    {
        $payload = $httpRequest->validated();
        $dueAt = $payload['due_at'] !== null
            ? CarbonImmutable::parse((string) $payload['due_at'])
            : null;

        $request = $this->patchDocumentRequestDetails->execute(
            actor: $httpRequest->user(),
            request: $request,
            dueAt: $dueAt,
        );

        $request->load(['assignedBroker', 'creator', 'documents.activeFile', 'comments.author']);
        $request->loadCount([
            'comments as portal_message_count' => static function ($q): void {
                $q->where('kind', Comment::KIND_PORTAL)
                    ->where(static function ($nested): void {
                        $nested->whereNull('requests.portal_messages_read_at')
                            ->orWhereColumn('comments.created_at', '>', 'requests.portal_messages_read_at');
                    });
            },
        ]);

        return $this->success(data: new DocumentRequestResource($request));
    }

    public function storeAdditionalDocument(
        StoreAdditionalRequestDocumentRequest $httpRequest,
        DocumentRequest $request,
    ): JsonResponse {
        $payload = $httpRequest->validated();

        $doc = $this->addAdditionalRequestDocument->execute(
            actor: $httpRequest->user(),
            request: $request,
            name: (string) $payload['name'],
            category: isset($payload['category']) ? (string) $payload['category'] : null,
            description: isset($payload['description']) ? (string) $payload['description'] : null,
            isRequired: (bool) ($payload['is_required'] ?? true),
            appliesToPrimary: (bool) ($payload['applies_to_primary'] ?? true),
            appliesToSecondary: (bool) ($payload['applies_to_secondary'] ?? false),
            acceptedFormats: isset($payload['accepted_formats']) && is_array($payload['accepted_formats'])
                ? array_values($payload['accepted_formats'])
                : null,
            maxSizeMb: (int) ($payload['max_size_mb'] ?? 20),
            notifyChannels: isset($payload['notify_channels']) && is_array($payload['notify_channels'])
                ? array_values($payload['notify_channels'])
                : ['email', 'sms'],
        );

        return $this->success(data: new DocumentResource($doc), status: 201);
    }

    private function resolveRangeDays(mixed $range): ?int
    {
        if (! is_string($range)) {
            return null;
        }

        return match (strtolower(trim($range))) {
            '7d' => 7,
            '30d' => 30,
            '90d' => 90,
            '365d' => 365,
            default => null,
        };
    }

    public function portalLink(DocumentRequest $request): JsonResponse
    {
        auth()->user()->can('view', $request) ?: abort(403);

        return $this->success(data: [
            'url' => $this->portalTokens->magicStaffLink($request),
        ]);
    }

    public function bulkTransition(BulkTransitionRequestRequest $httpRequest): JsonResponse
    {
        $payload = $httpRequest->validated();
        $result = $this->bulkTransitionAction->execute(
            actor: $httpRequest->user(),
            uuids: $payload['uuids'],
            target: $payload['target'],
            reason: $payload['reason'] ?? null,
        );

        return $this->success(
            data: $result,
            status: 200,
        );
    }

    public function store(StoreRequestRequest $httpRequest): JsonResponse
    {
        $payload = $httpRequest->validated();

        $template = null;
        if (! empty($payload['template_uuid'])) {
            $template = Template::where('uuid', $payload['template_uuid'])->firstOrFail();
        }

        $brokerId = null;
        if (! empty($payload['assigned_broker_uuid'])) {
            $brokerId = User::where('uuid', $payload['assigned_broker_uuid'])->value('id');
        }

        $documentRequest = $this->createAction->execute(
            actor: $httpRequest->user(),
            template: $template,
            assignedBrokerId: $brokerId,
            applicant: [
                'primary_name' => $payload['primary_applicant']['name'],
                'primary_email' => $payload['primary_applicant']['email'] ?? null,
                'primary_phone' => $payload['primary_applicant']['phone'] ?? null,
                'has_secondary' => (bool) ($payload['has_secondary_applicant'] ?? false),
                'secondary_name' => $payload['secondary_applicant']['name'] ?? null,
                'secondary_email' => $payload['secondary_applicant']['email'] ?? null,
                'secondary_phone' => $payload['secondary_applicant']['phone'] ?? null,
                'loan_scenario' => $payload['primary_applicant']['loan_scenario'] ?? null,
                'notes' => $payload['primary_applicant']['notes'] ?? null,
            ],
            clientDocuments: $payload['documents'] ?? [],
            dueAt: CarbonImmutable::parse((string) $payload['due_at']),
            allowPortalUploadAfterDueAt: (bool) $payload['allow_portal_upload_after_due_at'],
        );

        $documentRequest->load(['assignedBroker', 'creator', 'documents']);
        $documentRequest->loadCount([
            'comments as portal_message_count' => static function ($q): void {
                $q->where('kind', Comment::KIND_PORTAL)
                    ->where(static function ($nested): void {
                        $nested->whereNull('requests.portal_messages_read_at')
                            ->orWhereColumn('comments.created_at', '>', 'requests.portal_messages_read_at');
                    });
            },
        ]);

        return $this->success(data: new DocumentRequestResource($documentRequest), status: 201);
    }

    public function transition(
        TransitionRequestRequest $httpRequest,
        DocumentRequest $request,
    ): JsonResponse {
        $payload = $httpRequest->validated();

        try {
            $request = $this->transitionAction->execute(
                actor: $httpRequest->user(),
                request: $request,
                target: $payload['target'],
                reason: $payload['reason'] ?? null,
                confirmSend: (bool) ($payload['confirm_send'] ?? false),
            );
        } catch (TransitionNotFound $e) {
            return $this->failure(
                code: 'state.invalid_transition',
                message: "Cannot transition from '{$request->state}' to '{$payload['target']}'.",
                status: 422,
            );
        } catch (InvalidArgumentException $e) {
            return $this->failure(
                code: 'state.unknown_target',
                message: $e->getMessage(),
                status: 422,
            );
        }

        // {@see TransitionRequestState::execute} already returns a fresh model with
        // documents, assigned broker, and creator — avoid a second eager-load round-trip.
        $request->loadCount([
            'comments as portal_message_count' => static function ($q): void {
                $q->where('kind', Comment::KIND_PORTAL)
                    ->where(static function ($nested): void {
                        $nested->whereNull('requests.portal_messages_read_at')
                            ->orWhereColumn('comments.created_at', '>', 'requests.portal_messages_read_at');
                    });
            },
        ]);

        return $this->success(data: new DocumentRequestResource($request));
    }

    public function resendInvitation(DocumentRequest $request): JsonResponse
    {
        auth()->user()->can('resendInvitation', $request) ?: abort(403);
        $actor = auth()->user();

        try {
            $this->resendInvitationAction->execute($request, $actor);
        } catch (InvalidArgumentException $e) {
            return $this->failure(
                code: 'request.invitation_resend_unavailable',
                message: $e->getMessage(),
                status: 422,
            );
        }

        return $this->success(
            data: [
                'resent' => true,
            ],
        );
    }

    public function updateReminders(
        UpdateRequestRemindersRequest $httpRequest,
        DocumentRequest $request,
    ): JsonResponse {
        $payload = $httpRequest->validated();
        $updates = [];
        if (Schema::hasColumn('requests', 'reminder_schedule_override')) {
            $updates['reminder_schedule_override'] = $payload['reminder_schedule_override'] ?? null;
        }
        if (Schema::hasColumn('requests', 'reminder_channels_override')) {
            $updates['reminder_channels_override'] = $payload['reminder_channels_override'] ?? null;
        }
        if (Schema::hasColumn('requests', 'escalation_after_days_override')) {
            $updates['escalation_after_days_override'] = $payload['escalation_after_days_override'] ?? null;
        }
        if (Schema::hasColumn('requests', 'escalation_recipient_override')) {
            $updates['escalation_recipient_override'] = $payload['escalation_recipient_override'] ?? null;
        }

        if ($updates !== []) {
            $request->update($updates);
        }

        $request->load(['assignedBroker', 'creator', 'template', 'documents']);
        $request->loadCount([
            'comments as portal_message_count' => static function ($q): void {
                $q->where('kind', Comment::KIND_PORTAL)
                    ->where(static function ($nested): void {
                        $nested->whereNull('requests.portal_messages_read_at')
                            ->orWhereColumn('comments.created_at', '>', 'requests.portal_messages_read_at');
                    });
            },
        ]);

        return $this->success(data: new DocumentRequestResource($request));
    }

    public function sendReminder(
        SendRequestReminderRequest $httpRequest,
        DocumentRequest $request,
    ): JsonResponse {
        $payload = $httpRequest->validated();

        try {
            $this->sendReminderAction->execute(
                request: $request,
                actor: $httpRequest->user(),
                channels: $payload['channels'],
            );
        } catch (InvalidArgumentException $e) {
            return $this->failure(
                code: 'request.reminder_send_unavailable',
                message: $e->getMessage(),
                status: 422,
            );
        }

        return $this->success(data: ['sent' => true]);
    }

    public function destroy(DocumentRequest $request): JsonResponse
    {
        $user = auth()->user();
        $user?->can('delete', $request) ?: abort(403);
        $request->forceFill(['deleted_by_id' => $user?->id])->save();
        $request->delete();

        return $this->success(data: ['deleted' => true]);
    }
}
