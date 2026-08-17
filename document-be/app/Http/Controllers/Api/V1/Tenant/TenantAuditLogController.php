<?php

namespace App\Http\Controllers\Api\V1\Tenant;

use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\Tenant\TenantAuditLogResource;
use App\Models\AuditLog;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Models\DocumentRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TenantAuditLogController
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $user?->can(AppPermission::AuditView->value) ?: abort(403);

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));
        $query = AuditLog::query()
            ->with(['actor'])
            ->where('organization_id', $user->organization_id);

        $action = trim((string) $request->query('action', ''));
        if ($action !== '') {
            $query->where('action', $action);
        }

        $requestUuid = trim((string) $request->query('request_uuid', ''));
        if ($requestUuid !== '') {
            $internalRequestId = DocumentRequest::query()
                ->where('uuid', $requestUuid)
                ->where('organization_id', $user->organization_id)
                ->value('id');

            $query->where(function ($outer) use ($requestUuid, $internalRequestId): void {
                $outer->where(function ($q) use ($requestUuid): void {
                    $q->where('entity_type', DocumentRequest::class)
                        ->where('entity_id', $requestUuid);
                })
                    ->orWhere(function ($q) use ($requestUuid): void {
                        $q->where('entity_type', 'request')
                            ->where('entity_id', $requestUuid);
                    })
                    ->orWhere('metadata->request_uuid', $requestUuid)
                    ->orWhere('after_state->request_uuid', $requestUuid)
                    ->orWhere('before_state->request_uuid', $requestUuid);

                if ($internalRequestId !== null) {
                    $outer->orWhere(function ($q) use ($internalRequestId): void {
                        $q->where('entity_type', DocumentRequest::class)
                            ->where('entity_id', (string) $internalRequestId);
                    });

                    $docIds = Document::query()
                        ->where('request_id', $internalRequestId)
                        ->pluck('id')
                        ->map(static fn (int $id): string => (string) $id)
                        ->all();

                    if ($docIds !== []) {
                        $outer->orWhere(function ($q) use ($docIds): void {
                            $q->where('entity_type', Document::class)->whereIn('entity_id', $docIds);
                        });

                        $fileIds = DocumentFile::query()
                            ->whereIn('document_id', array_map(static fn (string $id): int => (int) $id, $docIds))
                            ->pluck('id')
                            ->map(static fn (int $id): string => (string) $id)
                            ->all();

                        if ($fileIds !== []) {
                            $outer->orWhere(function ($q) use ($fileIds): void {
                                $q->where('entity_type', DocumentFile::class)->whereIn('entity_id', $fileIds);
                            });
                        }
                    }

                    $outer->orWhere(function ($q) use ($internalRequestId): void {
                        $q->where('after_state->request_id', $internalRequestId)
                            ->orWhere('before_state->request_id', $internalRequestId);
                    });
                }
            });
        }

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $like = '%'.addcslashes($search, '%_\\').'%';
            $query->where(function ($q) use ($like): void {
                $q->where('action', 'like', $like)
                    ->orWhere('entity_type', 'like', $like)
                    ->orWhere('entity_id', 'like', $like)
                    ->orWhere('ip_address', 'like', $like)
                    ->orWhere('user_agent', 'like', $like)
                    ->orWhereHas('actor', function ($aq) use ($like): void {
                        $aq->where('name', 'like', $like)
                            ->orWhere('email', 'like', $like);
                    });
            });
        }

        $paginator = $query->orderByDesc('created_at')->paginate($perPage)->withQueryString();

        return $this->success([
            'items' => TenantAuditLogResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
            ],
        ]);
    }
}
