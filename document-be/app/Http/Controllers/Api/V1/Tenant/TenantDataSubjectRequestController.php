<?php

namespace App\Http\Controllers\Api\V1\Tenant;

use App\Domain\Enums\AppPermission;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Compliance\StoreDataSubjectRequest;
use App\Http\Requests\Api\Compliance\UpdateDataSubjectRequest;
use App\Http\Resources\Tenant\DataSubjectRequestResource;
use App\Models\DataSubjectRequest;
use App\Services\Audit\AuditLogger;
use App\Services\Compliance\DataSubjectRequestExecutor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TenantDataSubjectRequestController
{
    use ApiResponse;

    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly DataSubjectRequestExecutor $executor,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $user?->can(AppPermission::OrganizationsManage->value) ?: abort(403);

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 20)));
        $query = DataSubjectRequest::query()->with('requestedBy');

        $status = trim((string) $request->query('status', ''));
        if ($status !== '') {
            $query->where('status', $status);
        }

        $type = trim((string) $request->query('request_type', ''));
        if ($type !== '') {
            $query->where('request_type', $type);
        }

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $like = '%'.addcslashes($search, '%_\\').'%';
            $query->where(function ($q) use ($like): void {
                $q->where('subject_name', 'like', $like)
                    ->orWhere('subject_email', 'like', $like)
                    ->orWhere('uuid', 'like', $like);
            });
        }

        $paginator = $query
            ->orderByRaw("CASE WHEN status = 'open' THEN 0 WHEN status = 'in_progress' THEN 1 ELSE 2 END")
            ->orderBy('due_at')
            ->orderByDesc('created_at')
            ->paginate($perPage)
            ->withQueryString();

        return $this->success([
            'items' => DataSubjectRequestResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
            ],
        ]);
    }

    public function store(StoreDataSubjectRequest $request): JsonResponse
    {
        $user = $request->user();
        $user?->can(AppPermission::OrganizationsManage->value) ?: abort(403);
        $payload = $request->validated();

        $item = DataSubjectRequest::query()->create([
            'organization_id' => (int) $user->organization_id,
            'requested_by_user_id' => $user->id,
            'subject_type' => (string) $payload['subject_type'],
            'subject_name' => $payload['subject_name'] ?? null,
            'subject_email' => (string) $payload['subject_email'],
            'request_type' => (string) $payload['request_type'],
            'status' => DataSubjectRequest::STATUS_OPEN,
            'legal_region' => $payload['legal_region'] ?? null,
            'request_notes' => $payload['request_notes'] ?? null,
            'due_at' => isset($payload['due_at']) ? $payload['due_at'] : now()->addDays(30),
        ]);
        $item->load('requestedBy');

        $this->auditLogger->log(
            AuditAction::DataSubjectRequestCreated,
            actor: $user,
            entityType: DataSubjectRequest::class,
            entityId: $item->id,
            afterState: [
                'request_uuid' => $item->uuid,
                'request_type' => $item->request_type,
                'subject_email' => $item->subject_email,
                'status' => $item->status,
            ],
            organizationId: (int) $user->organization_id,
        );

        return $this->success(data: new DataSubjectRequestResource($item), status: 201);
    }

    public function update(UpdateDataSubjectRequest $request, DataSubjectRequest $dataRequest): JsonResponse
    {
        $user = $request->user();
        $user?->can(AppPermission::OrganizationsManage->value) ?: abort(403);
        $payload = $request->validated();

        $beforeState = [
            'status' => $dataRequest->status,
            'resolution_notes' => $dataRequest->resolution_notes,
        ];

        if (array_key_exists('request_notes', $payload)) {
            $dataRequest->request_notes = $payload['request_notes'];
        }
        if (array_key_exists('resolution_notes', $payload)) {
            $dataRequest->resolution_notes = $payload['resolution_notes'];
        }
        if (array_key_exists('status', $payload)) {
            $dataRequest->status = (string) $payload['status'];
        }

        if ($dataRequest->status === DataSubjectRequest::STATUS_COMPLETED) {
            $dataRequest->completed_at = now();
            $dataRequest->result_payload = $this->executor->execute($dataRequest);
        } elseif ($dataRequest->status !== DataSubjectRequest::STATUS_COMPLETED) {
            $dataRequest->completed_at = null;
            $dataRequest->result_payload = null;
        }

        $dataRequest->save();
        $dataRequest->load('requestedBy');

        $this->auditLogger->log(
            AuditAction::DataSubjectRequestUpdated,
            actor: $user,
            entityType: DataSubjectRequest::class,
            entityId: $dataRequest->id,
            beforeState: $beforeState,
            afterState: [
                'request_uuid' => $dataRequest->uuid,
                'status' => $dataRequest->status,
                'completed_at' => optional($dataRequest->completed_at)->toIso8601String(),
            ],
            organizationId: (int) $user->organization_id,
        );

        return $this->success(data: new DataSubjectRequestResource($dataRequest));
    }
}
