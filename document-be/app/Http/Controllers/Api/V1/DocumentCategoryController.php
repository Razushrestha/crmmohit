<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\DocumentCategories\StoreDocumentCategoryRequest;
use App\Http\Requests\Api\DocumentCategories\UpdateDocumentCategoryRequest;
use App\Http\Resources\DocumentCategoryResource;
use App\Models\DocumentCategory;
use App\Models\Document;
use App\Models\DocumentLibraryItem;
use App\Models\TemplateDocument;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;
use Illuminate\Http\Request;

class DocumentCategoryController
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $request->user()->can('viewAny', DocumentCategory::class) ?: abort(403);

        $businessType = $request->user()?->organization?->business_type;
        $orgId = (int) ($request->user()->organization_id ?? 0);
        $query = DocumentCategory::query()
            ->withoutGlobalScope('organization')
            ->where(function ($q) use ($orgId, $businessType): void {
                $q->where('organization_id', $orgId)
                    ->orWhere(function ($default) use ($businessType): void {
                        $default->whereNull('organization_id')
                            ->where('visible_to_tenants', true)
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
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('q')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $items = $query->orderBy('position')->orderBy('name')->get();
        $items = $this->appendLinkCounts($items, (int) $request->user()->organization_id);

        return $this->success(data: DocumentCategoryResource::collection($items));
    }

    public function store(StoreDocumentCategoryRequest $request): JsonResponse
    {
        $data = $request->validated();
        $item = DocumentCategory::create([
            ...$data,
            'organization_id' => $request->user()->organization_id,
            'business_type' => $request->user()?->organization?->business_type,
            'created_by_id' => $request->user()->id,
            'updated_by_id' => $request->user()->id,
            'status' => $data['status'] ?? 'active',
            'position' => $data['position'] ?? 0,
        ]);

        return $this->success(data: new DocumentCategoryResource($item), status: 201);
    }

    public function update(UpdateDocumentCategoryRequest $request, DocumentCategory $category): JsonResponse
    {
        if ($category->organization_id === null) {
            return $this->failure(
                code: 'category.default_protected',
                message: 'Default platform categories are read-only for tenant admins.',
                status: 422,
            );
        }
        $category->update([
            ...$request->validated(),
            'updated_by_id' => $request->user()->id,
        ]);

        return $this->success(data: new DocumentCategoryResource($category->fresh()));
    }

    public function destroy(Request $request, DocumentCategory $category): JsonResponse
    {
        if ($category->organization_id === null) {
            return $this->failure(
                code: 'category.default_protected',
                message: 'Default platform categories cannot be deleted from tenant scope.',
                status: 422,
            );
        }
        $request->user()->can('delete', $category) ?: abort(403);
        $linkedCount = $this->linkedCount((int) $request->user()->organization_id, (string) $category->name);
        if ($linkedCount > 0) {
            return $this->failure(
                code: 'category.in_use',
                message: 'This category cannot be deleted while documents are still linked to it.',
                status: 422,
                details: ['linked_documents_count' => $linkedCount],
            );
        }
        $category->delete();

        return $this->success(data: ['deleted' => true]);
    }

    private function appendLinkCounts(Collection $items, int $organizationId): Collection
    {
        return $items->map(function (DocumentCategory $item) use ($organizationId): DocumentCategory {
            $item->setAttribute(
                'linked_documents_count',
                $this->linkedCount($organizationId, (string) $item->name),
            );

            return $item;
        });
    }

    private function linkedCount(int $organizationId, string $name): int
    {
        $libraryCount = DocumentLibraryItem::query()
            ->where('organization_id', $organizationId)
            ->where('category', $name)
            ->where('status', '!=', DocumentLibraryItem::STATUS_DELETED)
            ->count();

        $templateCount = TemplateDocument::query()
            ->where('category', $name)
            ->whereHas('template', static function ($q) use ($organizationId): void {
                $q->where('organization_id', $organizationId);
            })
            ->count();

        $requestCount = Document::query()
            ->where('category', $name)
            ->whereHas('request', static function ($q) use ($organizationId): void {
                $q->where('organization_id', $organizationId);
            })
            ->count();

        return $libraryCount + $templateCount + $requestCount;
    }
}
