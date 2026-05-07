<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Documents\IndexDocumentMetadataExtractionsRequest;
use App\Http\Requests\Api\Documents\UpdateDocumentMetadataOverrideRequest;
use App\Http\Requests\Api\Documents\UpsertFilenameTemplateRequest;
use App\Http\Resources\DocumentMetadataExtractionListItemResource;
use App\Http\Resources\DocumentMetadataExtractionResource;
use App\Jobs\ProcessDocumentMetadataExtraction;
use App\Models\Document;
use App\Models\DocumentFilenameTemplate;
use App\Models\DocumentMetadataExtraction;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DocumentMetadataController
{
    use ApiResponse;

    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function show(Document $document): JsonResponse
    {
        auth()->user()->can('view', $document) ?: abort(403);
        $extraction = $document->metadataExtractions()->latest()->first();
        if (! $extraction) {
            return $this->success(data: null);
        }

        return $this->success(data: new DocumentMetadataExtractionResource($extraction));
    }

    public function updateOverride(UpdateDocumentMetadataOverrideRequest $request, Document $document): JsonResponse
    {
        auth()->user()->can('review', $document) ?: abort(403);
        $extraction = $document->metadataExtractions()->latest()->firstOrFail();
        $payload = $request->validated();

        $before = [
            'override_data' => $extraction->override_data,
            'override_reason' => $extraction->override_reason,
        ];

        $extraction->update([
            'override_data' => $payload['override_data'],
            'override_reason' => $payload['override_reason'],
            'overridden_by_id' => $request->user()->id,
            'overridden_at' => now(),
        ]);

        $this->auditLogger->log(
            AuditAction::DocumentMetadataOverrideUpdated,
            actor: $request->user(),
            entityType: get_class($extraction),
            entityId: $extraction->id,
            beforeState: $before,
            afterState: [
                'override_data' => $extraction->override_data,
                'override_reason' => $extraction->override_reason,
            ],
            metadata: ['document_uuid' => $document->uuid],
            organizationId: $document->request->organization_id,
        );

        return $this->success(data: new DocumentMetadataExtractionResource($extraction->fresh()));
    }

    public function reprocess(Request $request, Document $document): JsonResponse
    {
        auth()->user()->can('review', $document) ?: abort(403);
        $activeFile = $document->activeFile;
        if (! $activeFile) {
            return $this->failure('document.no_active_file', 'No active file available for reprocess.', 422);
        }

        ProcessDocumentMetadataExtraction::dispatch($document->id, $activeFile->id);

        $this->auditLogger->log(
            AuditAction::DocumentMetadataReprocessed,
            actor: $request->user(),
            entityType: Document::class,
            entityId: $document->id,
            metadata: ['document_uuid' => $document->uuid, 'file_uuid' => $activeFile->uuid],
            organizationId: $document->request->organization_id,
        );

        return $this->success(data: ['queued' => true]);
    }

    public function extractionIndex(IndexDocumentMetadataExtractionsRequest $request): JsonResponse
    {
        $orgId = $request->user()->organization_id;

        $perPage = min((int) $request->validated('per_page', 25), 100);
        $data = $request->validated();
        $filter = $data['filter'] ?? 'all';
        $defaultMax = (int) round((float) config('document-ai.low_confidence_threshold', 0.7) * 100);
        $maxConf = max(1, min(99, (int) ($data['max_confidence'] ?? $defaultMax)));

        $latestIds = DB::table('document_metadata_extractions')
            ->selectRaw('max(id) as id')
            ->where('organization_id', $orgId)
            ->groupBy('document_id')
            ->pluck('id');

        if ($latestIds->isEmpty()) {
            return $this->success(data: [
                'items' => [],
                'meta' => [
                    'current_page' => 1,
                    'last_page' => 1,
                    'total' => 0,
                    'per_page' => $perPage,
                ],
            ]);
        }

        $query = DocumentMetadataExtraction::query()
            ->whereIn('id', $latestIds)
            ->whereHas('document')
            ->with([
                'document' => static fn ($q) => $q->select('id', 'uuid', 'name', 'request_id'),
                'document.request' => static fn ($q) => $q->select('id', 'uuid', 'primary_applicant_name'),
            ])
            ->orderByDesc('updated_at');

        if ($filter === 'low_confidence') {
            $query
                ->where('status', 'completed')
                ->whereNotNull('overall_confidence')
                ->where('overall_confidence', '<', $maxConf);
        } elseif ($filter === 'failed') {
            $query->where('status', 'failed');
        }

        $paginator = $query->paginate($perPage)->withQueryString();

        return $this->success(data: [
            'items' => DocumentMetadataExtractionListItemResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
            ],
        ]);
    }

    public function templateIndex(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasRole('admin')) {
            abort(403);
        }

        $rows = DocumentFilenameTemplate::query()
            ->where('organization_id', $user->organization_id)
            ->where(function ($q) use ($user): void {
                $q->whereNull('user_id')->orWhere('user_id', $user->id);
            })
            ->orderBy('document_type')
            ->get(['document_type', 'template', 'is_active', 'user_id']);

        return $this->success(data: $rows->map(fn ($row) => [
            'document_type' => $row->document_type,
            'template' => $row->template,
            'is_active' => (bool) $row->is_active,
            'scope' => $row->user_id ? 'admin' : 'organization_default',
        ])->values());
    }

    public function templateUpsert(UpsertFilenameTemplateRequest $request): JsonResponse
    {
        $user = $request->user();
        $payload = $request->validated();

        $row = DocumentFilenameTemplate::updateOrCreate(
            [
                'organization_id' => $user->organization_id,
                'user_id' => $user->id,
                'document_type' => $payload['document_type'],
            ],
            [
                'template' => $payload['template'],
                'is_active' => (bool) ($payload['is_active'] ?? true),
            ],
        );

        $this->auditLogger->log(
            AuditAction::DocumentFilenameTemplateUpdated,
            actor: $user,
            entityType: DocumentFilenameTemplate::class,
            entityId: $row->id,
            afterState: [
                'document_type' => $row->document_type,
                'template' => $row->template,
                'is_active' => (bool) $row->is_active,
            ],
            organizationId: $user->organization_id,
        );

        return $this->success(data: [
            'document_type' => $row->document_type,
            'template' => $row->template,
            'is_active' => (bool) $row->is_active,
        ]);
    }
}
