<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\DocumentLibrary\StoreDocumentLibraryItemRequest;
use App\Http\Requests\Api\DocumentLibrary\UpdateDocumentLibraryItemRequest;
use App\Http\Resources\DocumentLibraryItemResource;
use App\Models\DocumentLibraryItem;
use App\Services\Audit\AuditLogger;
use App\Services\DocumentLibrary\DocumentLibraryItemUsageAnalyzer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DocumentLibraryController
{
    use ApiResponse;

    public function __construct(
        private readonly DocumentLibraryItemUsageAnalyzer $libraryItemUsage,
        private readonly AuditLogger $auditLogger,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $request->user()->can('viewAny', DocumentLibraryItem::class) ?: abort(403);

        $businessType = $request->user()?->organization?->business_type;
        $orgId = (int) ($request->user()->organization_id ?? 0);
        $statusFilter = $request->query('status');

        $query = DocumentLibraryItem::query()
            ->withoutGlobalScope('organization')
            ->where(function ($q) use ($orgId, $businessType, $statusFilter): void {
                $q->where(function ($orgScoped) use ($orgId, $statusFilter): void {
                    $orgScoped->where('organization_id', $orgId);
                    $orgScoped->where('status', '!=', DocumentLibraryItem::STATUS_DELETED);
                    if (is_string($statusFilter) && $statusFilter !== '') {
                        $orgScoped->where('status', $statusFilter);
                    } else {
                        $orgScoped->whereIn('status', [
                            DocumentLibraryItem::STATUS_ACTIVE,
                            DocumentLibraryItem::STATUS_ARCHIVED,
                        ]);
                    }
                })->orWhere(function ($default) use ($businessType): void {
                    $default->whereNull('organization_id')
                        ->where('status', 'active')
                        ->when(
                            is_string($businessType) && $businessType !== '',
                            fn ($scope) => $scope->where(function ($platform) use ($businessType): void {
                                $platform->where('published_to_all_businesses', true)
                                    ->orWhere(function ($scoped) use ($businessType): void {
                                        $scoped->where('business_type', $businessType)
                                            ->where('published_to_all_businesses', false);
                                    });
                            }),
                            fn ($scope) => $scope->whereRaw('1 = 0')
                        );
                });
            });

        if ($search = $request->query('q')) {
            $query->where(function ($q) use ($search): void {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('category', 'like', "%{$search}%");
            });
        }

        $items = $query->orderBy('category')->orderBy('position')->orderBy('name')->get();

        return $this->success(data: DocumentLibraryItemResource::collection($items));
    }

    public function deletionPreview(Request $request, DocumentLibraryItem $item): JsonResponse
    {
        $request->user()->can('viewAny', DocumentLibraryItem::class) ?: abort(403);
        $fail = $this->ensureTenantOwnedLibraryItem($request, $item);
        if ($fail !== null) {
            return $fail;
        }

        $activeCount = $this->libraryItemUsage->countActiveRequests($item);
        $historical = $this->libraryItemUsage->hasHistoricalSubmissions($item);

        return $this->success(data: [
            'active_request_count' => $activeCount,
            'has_historical_submissions' => $historical,
            'blocked_by_active_requests' => $activeCount > 0,
            'can_soft_delete' => $activeCount === 0 && $item->status !== DocumentLibraryItem::STATUS_DELETED,
        ]);
    }

    public function store(StoreDocumentLibraryItemRequest $request): JsonResponse
    {
        $data = $request->validated();

        $item = DocumentLibraryItem::create([
            ...$data,
            'organization_id' => $request->user()->organization_id,
            'business_type' => $request->user()?->organization?->business_type,
            'created_by_id' => $request->user()->id,
            'updated_by_id' => $request->user()->id,
            'applies_to_primary' => $data['applies_to_primary'] ?? true,
            'applies_to_secondary' => $data['applies_to_secondary'] ?? false,
            'max_size_mb' => $data['max_size_mb'] ?? 20,
            'status' => $data['status'] ?? DocumentLibraryItem::STATUS_ACTIVE,
            'position' => $data['position'] ?? 0,
        ]);

        return $this->success(data: new DocumentLibraryItemResource($item), status: 201);
    }

    public function update(UpdateDocumentLibraryItemRequest $request, DocumentLibraryItem $item): JsonResponse
    {
        if ($item->organization_id === null) {
            return $this->failure(
                code: 'document.default_protected',
                message: 'Default platform documents are read-only for tenant admins.',
                status: 422,
            );
        }
        $data = $request->validated();
        if (isset($data['status']) && $data['status'] === DocumentLibraryItem::STATUS_DELETED) {
            return $this->failure(
                code: 'library_item.invalid_status',
                message: 'Use DELETE to remove a library document.',
                status: 422,
            );
        }

        $item->update([
            ...$data,
            'updated_by_id' => $request->user()->id,
        ]);

        return $this->success(data: new DocumentLibraryItemResource($item->fresh()));
    }

    public function destroy(Request $request, DocumentLibraryItem $item): JsonResponse
    {
        $fail = $this->ensureTenantOwnedLibraryItem($request, $item);
        if ($fail !== null) {
            return $fail;
        }
        $request->user()->can('delete', $item) ?: abort(403);

        if ($item->status === DocumentLibraryItem::STATUS_DELETED) {
            return $this->failure(
                code: 'library_item.already_deleted',
                message: 'This document has already been removed from the library.',
                status: 422,
            );
        }

        $activeCount = $this->libraryItemUsage->countActiveRequests($item);
        if ($activeCount > 0) {
            return $this->failure(
                code: 'library_item.active_requests',
                message: 'You cannot delete this document because it is currently used in active requests. You can archive it instead. Existing requests will continue, but no new requests can use this document.',
                status: 422,
                details: ['active_request_count' => $activeCount],
            );
        }

        $historical = $this->libraryItemUsage->hasHistoricalSubmissions($item);
        if ($historical && ! $request->boolean('confirm_historical')) {
            return $this->failure(
                code: 'library_item.confirm_historical_delete_required',
                message: 'This document has historical submissions. Deleting it will NOT remove previously uploaded files or records. Confirm to continue.',
                status: 409,
                details: ['has_historical_submissions' => true],
            );
        }

        $before = ['status' => $item->status, 'name' => $item->name];
        $item->update([
            'status' => DocumentLibraryItem::STATUS_DELETED,
            'updated_by_id' => $request->user()->id,
        ]);

        $this->auditLogger->log(
            AuditAction::DocumentLibraryItemSoftDeleted,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: DocumentLibraryItem::class,
            entityId: (string) $item->uuid,
            beforeState: $before,
            afterState: ['status' => DocumentLibraryItem::STATUS_DELETED],
            metadata: ['action' => 'document_library_soft_deleted'],
            organizationId: $item->organization_id,
        );

        return $this->success(data: ['deleted' => true]);
    }

    private function ensureTenantOwnedLibraryItem(Request $request, DocumentLibraryItem $item): ?JsonResponse
    {
        if ($item->organization_id === null) {
            return $this->failure(
                code: 'document.default_protected',
                message: 'Default platform documents cannot be deleted from tenant scope.',
                status: 422,
            );
        }
        if ((int) $item->organization_id !== (int) $request->user()->organization_id) {
            abort(404);
        }

        return null;
    }
}
