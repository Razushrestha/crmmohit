<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Actions\Templates\DeleteTemplate;
use App\Domain\Enums\ActorType;
use App\Domain\Enums\AppPermission;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Resources\DocumentCategoryResource;
use App\Http\Resources\DocumentLibraryItemResource;
use App\Http\Resources\TemplateResource;
use App\Models\Document;
use App\Models\DocumentCategory;
use App\Models\DocumentLibraryItem;
use App\Models\Organization;
use App\Models\PlatformIndustry;
use App\Models\Template;
use App\Models\TemplateDocument;
use App\Services\Audit\AuditLogger;
use App\Services\Platform\NotifyTenantAdminsOfBlueprintCategoryChange;
use App\Services\Platform\NotifyTenantAdminsOfBlueprintDocumentChange;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

final class PlatformDocumentBlueprintController
{
    use ApiResponse;

    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly NotifyTenantAdminsOfBlueprintCategoryChange $notifyTenantAdminsOfBlueprintCategoryChange,
        private readonly NotifyTenantAdminsOfBlueprintDocumentChange $notifyTenantAdminsOfBlueprintDocumentChange,
        private readonly DeleteTemplate $deleteTemplate,
    ) {}

    public function industries(Request $request): JsonResponse
    {
        $this->abortUnlessCanRead($request);

        $items = PlatformIndustry::query()
            ->orderBy('position')
            ->orderBy('label')
            ->get()
            ->map(fn (PlatformIndustry $industry): array => $this->industryPayload($industry))
            ->values();

        return $this->success(data: ['items' => $items]);
    }

    public function storeIndustry(Request $request): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $data = $request->validate([
            'label' => ['required', 'string', 'max:120'],
            'key' => ['sometimes', 'nullable', 'string', 'max:64'],
        ]);

        $label = trim((string) $data['label']);
        $key = trim((string) ($data['key'] ?? ''));
        $key = $key !== '' ? Str::slug($key, '_') : Str::slug($label, '_');

        $exists = PlatformIndustry::query()->where('key', $key)->exists();
        if ($exists) {
            return $this->failure(
                'industry.exists',
                'Industry already exists.',
                422,
            );
        }

        $industry = PlatformIndustry::query()->create([
            'key' => $key,
            'label' => $label,
            'position' => (int) PlatformIndustry::query()->max('position') + 1,
            'is_active' => true,
            'status' => PlatformIndustry::STATUS_ACTIVE,
        ]);

        return $this->success(data: $this->industryPayload($industry), status: 201);
    }

    public function updateIndustry(Request $request, string $industryKey): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $industry = PlatformIndustry::query()->where('key', $industryKey)->first();
        if (! $industry) {
            return $this->failure('industry.not_found', 'Business type not found.', 404);
        }

        $data = $request->validate([
            'label' => ['sometimes', 'string', 'max:120'],
            'is_active' => ['sometimes', 'boolean'],
            'status' => ['sometimes', 'string', Rule::in([PlatformIndustry::STATUS_ACTIVE, PlatformIndustry::STATUS_ARCHIVED])],
        ]);

        if (isset($data['status'])) {
            $industry->status = (string) $data['status'];
            $industry->is_active = $data['status'] === PlatformIndustry::STATUS_ACTIVE;
        } elseif (isset($data['is_active'])) {
            $industry->is_active = (bool) $data['is_active'];
            $industry->status = $data['is_active']
                ? PlatformIndustry::STATUS_ACTIVE
                : PlatformIndustry::STATUS_ARCHIVED;
        }

        if (isset($data['label'])) {
            $industry->label = trim((string) $data['label']);
        }

        $industry->save();

        return $this->success(data: $this->industryPayload($industry->fresh() ?? $industry));
    }

    public function industryTenantUsage(Request $request, string $industryKey): JsonResponse
    {
        $this->abortUnlessCanRead($request);

        $industry = PlatformIndustry::query()->where('key', $industryKey)->first();
        if (! $industry) {
            return $this->failure('industry.not_found', 'Business type not found.', 404);
        }

        $count = Organization::countBlockingSubscriptionsForBusinessType($industry->key);

        return $this->success(data: [
            'blocking_tenant_count' => $count,
            'can_delete' => $count === 0,
        ]);
    }

    public function archiveIndustry(Request $request, string $industryKey): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $industry = PlatformIndustry::query()->where('key', $industryKey)->first();
        if (! $industry) {
            return $this->failure('industry.not_found', 'Business type not found.', 404);
        }

        $before = [
            'uuid' => (string) $industry->uuid,
            'key' => (string) $industry->key,
            'label' => (string) $industry->label,
            'status' => (string) $industry->status,
            'is_active' => (bool) $industry->is_active,
        ];

        $industry->status = PlatformIndustry::STATUS_ARCHIVED;
        $industry->is_active = false;
        $industry->save();

        $fresh = $industry->fresh() ?? $industry;

        $this->auditLogger->log(
            AuditAction::PlatformIndustryArchived,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: 'platform_industry',
            entityId: (string) $fresh->uuid,
            beforeState: $before,
            afterState: [
                'uuid' => (string) $fresh->uuid,
                'key' => (string) $fresh->key,
                'label' => (string) $fresh->label,
                'status' => (string) $fresh->status,
                'is_active' => (bool) $fresh->is_active,
            ],
            metadata: [
                'actor_user_uuid' => $request->user()?->uuid,
            ],
            organizationId: null,
        );

        return $this->success(data: $this->industryPayload($fresh));
    }

    public function destroyIndustry(Request $request, string $industryKey): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $industry = PlatformIndustry::query()->where('key', $industryKey)->first();
        if (! $industry) {
            return $this->failure('industry.not_found', 'Business type not found.', 404);
        }

        $blockingCount = Organization::countBlockingSubscriptionsForBusinessType($industry->key);
        if ($blockingCount > 0) {
            return $this->failure(
                code: 'CATEGORY_IN_USE',
                message: sprintf(
                    'This category is currently assigned to %d tenant(s). You must reassign or remove them before deleting this category.',
                    $blockingCount,
                ),
                status: 409,
                details: ['tenant_count' => $blockingCount],
            );
        }

        $beforeDelete = [
            'uuid' => (string) $industry->uuid,
            'key' => (string) $industry->key,
            'label' => (string) $industry->label,
            'status' => (string) $industry->status,
        ];

        Template::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->where('business_type', $industry->key)
            ->delete();

        DocumentCategory::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->where('business_type', $industry->key)
            ->delete();

        DocumentLibraryItem::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->where('business_type', $industry->key)
            ->delete();

        $this->auditLogger->log(
            AuditAction::PlatformIndustryDeleted,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: 'platform_industry',
            entityId: (string) $industry->uuid,
            beforeState: $beforeDelete,
            afterState: null,
            metadata: [
                'action' => 'DELETE',
                'actor_user_uuid' => $request->user()?->uuid,
            ],
            organizationId: null,
        );

        $industry->delete();

        return $this->success(data: ['deleted' => true]);
    }

    public function templates(Request $request): JsonResponse
    {
        $this->abortUnlessCanRead($request);

        $industry = trim((string) $request->query('industry', ''));
        $query = Template::query()
            ->withoutGlobalScope('organization')
            ->with('documents')
            ->whereNull('organization_id');
        if ($industry !== '') {
            $query->where('business_type', $industry);
        }

        $items = $query->orderBy('name')->get();

        return $this->success(data: [
            'items' => TemplateResource::collection($items),
        ]);
    }

    public function storeTemplate(Request $request): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $data = $request->validate([
            'industry' => ['required', 'string', 'max:64'],
            'name' => ['required', 'string', 'max:180'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'default_due_days' => ['sometimes', 'integer', 'min:1', 'max:730'],
        ]);

        $template = Template::query()
            ->withoutGlobalScope('organization')
            ->create([
                'organization_id' => null,
                'business_type' => (string) $data['industry'],
                'name' => (string) $data['name'],
                'description' => $data['description'] ?? null,
                'default_due_days' => (int) ($data['default_due_days'] ?? 14),
                'created_by_id' => $request->user()?->id,
                'published_at' => null,
            ]);

        return $this->success(
            data: new TemplateResource($template->load('documents')),
            status: 201,
        );
    }

    public function cloneTemplate(Request $request, Template $template): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($template->organization_id !== null) {
            return $this->failure('template.not_default', 'Only default templates can be cloned from platform.', 422);
        }

        $data = $request->validate([
            'target_industry' => ['required', 'string', 'max:64'],
        ]);

        $copy = Template::query()
            ->withoutGlobalScope('organization')
            ->create([
                'organization_id' => null,
                'business_type' => (string) $data['target_industry'],
                'name' => $template->name.' (Clone)',
                'description' => $template->description,
                'default_due_days' => $template->default_due_days,
                'reminder_schedule' => $template->reminder_schedule,
                'reminder_channels' => $template->reminder_channels,
                'created_by_id' => $request->user()?->id,
                'published_at' => null,
            ]);

        foreach ($template->documents()->orderBy('position')->get() as $doc) {
            $copy->documents()->create([
                'name' => $doc->name,
                'category' => $doc->category,
                'description' => $doc->description,
                'is_required' => $doc->is_required,
                'applies_to_primary' => $doc->applies_to_primary,
                'applies_to_secondary' => $doc->applies_to_secondary,
                'accepted_formats' => $doc->accepted_formats,
                'max_size_mb' => $doc->max_size_mb,
                'visibility_rules' => $doc->visibility_rules,
                'position' => $doc->position,
            ]);
        }

        return $this->success(data: new TemplateResource($copy->load('documents')), status: 201);
    }

    public function publishTemplate(Request $request, Template $template): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($template->organization_id !== null) {
            return $this->failure('template.not_default', 'Only default templates can be published from platform.', 422);
        }

        $template->forceFill(['published_at' => now()])->save();

        return $this->success(data: new TemplateResource($template->fresh('documents')));
    }

    public function updateTemplate(Request $request, Template $template): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($fail = $this->ensureDefaultBlueprintTemplate($template)) {
            return $fail;
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:180'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'default_due_days' => ['sometimes', 'integer', 'min:1', 'max:730'],
        ]);

        $before = [
            'name' => $template->name,
            'default_due_days' => (int) $template->default_due_days,
        ];

        if (isset($data['name'])) {
            $template->name = (string) $data['name'];
        }
        if (array_key_exists('description', $data)) {
            $template->description = $data['description'];
        }
        if (isset($data['default_due_days'])) {
            $template->default_due_days = (int) $data['default_due_days'];
        }
        $template->save();

        $fresh = $template->fresh('documents') ?? $template;

        $this->auditLogger->log(
            AuditAction::TemplateUpdated,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: Template::class,
            entityId: (string) $fresh->uuid,
            beforeState: $before,
            afterState: [
                'name' => $fresh->name,
                'default_due_days' => (int) $fresh->default_due_days,
            ],
            metadata: ['scope' => 'platform_blueprint'],
            organizationId: null,
        );

        return $this->success(data: new TemplateResource($fresh));
    }

    public function destroyTemplate(Request $request, Template $template): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($fail = $this->ensureDefaultBlueprintTemplate($template)) {
            return $fail;
        }

        $usage = $template->requests()->count();
        if ($usage > 0) {
            return $this->failure(
                code: 'template.in_use',
                message: 'This default template cannot be deleted while document requests still reference it.',
                status: 422,
                details: ['request_count' => $usage],
            );
        }

        $this->deleteTemplate->execute($request->user(), $template);

        return $this->success(data: ['deleted' => true]);
    }

    public function storeTemplateDocument(Request $request, Template $template): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($fail = $this->ensureDefaultBlueprintTemplate($template)) {
            return $fail;
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'category' => ['sometimes', 'nullable', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'is_required' => ['sometimes', 'boolean'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
        ]);

        $industry = (string) $template->business_type;
        $category = isset($data['category']) ? trim((string) $data['category']) : '';
        $categoryAfter = $category !== '' ? $category : null;
        if ($categoryAfter !== null
            && ! $this->blueprintDocumentCategoryExists($categoryAfter, $industry, false)) {
            return $this->failure(
                code: 'document.category_not_found',
                message: 'Category must exist for the selected business type.',
                status: 422,
            );
        }

        $position = array_key_exists('position', $data)
            ? (int) $data['position']
            : (int) ($template->documents()->max('position') ?? -1) + 1;

        $doc = $template->documents()->create([
            'name' => trim((string) $data['name']),
            'category' => $categoryAfter,
            'description' => $data['description'] ?? null,
            'is_required' => (bool) ($data['is_required'] ?? true),
            'applies_to_primary' => true,
            'applies_to_secondary' => false,
            'accepted_formats' => ['pdf', 'jpg', 'png', 'docx', 'xlsx'],
            'max_size_mb' => 20,
            'position' => $position,
        ]);

        $this->auditLogger->log(
            AuditAction::TemplateUpdated,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: Template::class,
            entityId: (string) $template->uuid,
            beforeState: null,
            afterState: ['template_document_added' => $doc->uuid],
            metadata: ['scope' => 'platform_blueprint'],
            organizationId: null,
        );

        return $this->success(
            data: new TemplateResource($template->fresh('documents')),
            status: 201,
        );
    }

    public function updateTemplateDocument(
        Request $request,
        Template $template,
        TemplateDocument $document,
    ): JsonResponse {
        $this->abortUnlessCanManage($request);

        if ($fail = $this->ensureDefaultBlueprintTemplate($template)) {
            return $fail;
        }

        if ((int) $document->template_id !== (int) $template->getKey()) {
            return $this->failure('template.document_mismatch', 'Document does not belong to this template.', 404);
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:180'],
            'category' => ['sometimes', 'nullable', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'is_required' => ['sometimes', 'boolean'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
        ]);

        $industry = (string) $template->business_type;
        if (array_key_exists('category', $data)) {
            $catRaw = $data['category'];
            $categoryAfter = $catRaw !== null && trim((string) $catRaw) !== ''
                ? trim((string) $catRaw)
                : null;
            if ($categoryAfter !== null
                && ! $this->blueprintDocumentCategoryExists($categoryAfter, $industry, false)) {
                return $this->failure(
                    code: 'document.category_not_found',
                    message: 'Category must exist for the selected business type.',
                    status: 422,
                );
            }
            $document->category = $categoryAfter;
        }

        if (isset($data['name'])) {
            $document->name = trim((string) $data['name']);
        }
        if (array_key_exists('description', $data)) {
            $document->description = $data['description'];
        }
        if (array_key_exists('is_required', $data)) {
            $document->is_required = (bool) $data['is_required'];
        }
        if (isset($data['position'])) {
            $document->position = (int) $data['position'];
        }
        $document->save();

        $this->auditLogger->log(
            AuditAction::TemplateUpdated,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: Template::class,
            entityId: (string) $template->uuid,
            beforeState: null,
            afterState: ['template_document_updated' => $document->uuid],
            metadata: ['scope' => 'platform_blueprint'],
            organizationId: null,
        );

        return $this->success(data: new TemplateResource($template->fresh('documents')));
    }

    public function destroyTemplateDocument(
        Request $request,
        Template $template,
        TemplateDocument $document,
    ): JsonResponse {
        $this->abortUnlessCanManage($request);

        if ($fail = $this->ensureDefaultBlueprintTemplate($template)) {
            return $fail;
        }

        if ((int) $document->template_id !== (int) $template->getKey()) {
            return $this->failure('template.document_mismatch', 'Document does not belong to this template.', 404);
        }

        $document->delete();

        $this->auditLogger->log(
            AuditAction::TemplateUpdated,
            actor: $request->user(),
            actorType: ActorType::User,
            entityType: Template::class,
            entityId: (string) $template->uuid,
            beforeState: null,
            afterState: ['template_document_deleted' => $document->uuid],
            metadata: ['scope' => 'platform_blueprint'],
            organizationId: null,
        );

        return $this->success(data: new TemplateResource($template->fresh('documents')));
    }

    private function ensureDefaultBlueprintTemplate(Template $template): ?JsonResponse
    {
        if ($template->organization_id !== null) {
            return $this->failure(
                'template.not_default',
                'Only default platform templates can be managed here.',
                422,
            );
        }

        return null;
    }

    public function categories(Request $request): JsonResponse
    {
        $this->abortUnlessCanRead($request);

        $industry = trim((string) $request->query('industry', ''));

        return $this->success(data: [
            'items' => DocumentCategoryResource::collection(
                $this->blueprintCategoriesQuery($industry)->get(),
            ),
        ]);
    }

    /**
     * GET …/document-blueprints/businesses/{business}/categories — `{business}` is registry UUID or key.
     */
    public function categoriesForBusiness(Request $request, string $business): JsonResponse
    {
        $this->abortUnlessCanRead($request);
        $industryKey = (string) $this->resolvePlatformIndustryForRead($business)->key;

        return $this->success(data: [
            'items' => DocumentCategoryResource::collection(
                $this->blueprintCategoriesQuery($industryKey)->get(),
            ),
        ]);
    }

    /**
     * POST …/document-blueprints/businesses/{business}/categories — body: name, optional status, position.
     */
    public function storeCategoryForBusiness(Request $request, string $business): JsonResponse
    {
        $this->abortUnlessCanManage($request);
        $industryKey = (string) $this->resolvePlatformIndustryForRead($business)->key;
        $request->merge(['industry' => $industryKey]);

        return $this->storeCategory($request);
    }

    /**
     * @return Builder<DocumentCategory>
     */
    private function blueprintCategoriesQuery(string $businessTypeKey): Builder
    {
        $query = DocumentCategory::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->orderBy('position')
            ->orderBy('name');
        if ($businessTypeKey !== '') {
            $query->where(function ($q) use ($businessTypeKey): void {
                $q->where(function ($scoped) use ($businessTypeKey): void {
                    $scoped->where('business_type', $businessTypeKey)
                        ->where('published_to_all_businesses', false);
                })->orWhere('published_to_all_businesses', true);
            });
        }

        return $query;
    }

    private function blueprintCategoryNameTaken(
        string $name,
        string $industryKey,
        bool $publishedGlobal,
        ?int $exceptCategoryId = null,
    ): bool {
        $normalized = mb_strtolower(trim($name));
        $q = DocumentCategory::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->whereRaw('LOWER(name) = ?', [$normalized]);

        if ($publishedGlobal) {
            $q->where('published_to_all_businesses', true);
        } else {
            $q->where('business_type', $industryKey)
                ->where('published_to_all_businesses', false);
        }

        if ($exceptCategoryId !== null) {
            $q->whereKeyNot($exceptCategoryId);
        }

        return $q->exists();
    }

    private function resolvePlatformIndustryForRead(string $uuidOrKey): PlatformIndustry
    {
        return PlatformIndustry::query()
            ->where(function ($q) use ($uuidOrKey): void {
                $q->where('uuid', $uuidOrKey)->orWhere('key', $uuidOrKey);
            })
            ->firstOrFail();
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $data = $request->validate([
            'industry' => [
                'required',
                'string',
                'max:64',
                Rule::exists('platform_industries', 'key'),
            ],
            'name' => ['required', 'string', 'max:120'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'status' => ['sometimes', 'string', 'in:active,inactive'],
            'published_to_all_businesses' => ['sometimes', 'boolean'],
        ]);

        $industryKey = (string) $data['industry'];
        $publishedGlobal = (bool) ($data['published_to_all_businesses'] ?? false);
        $name = trim((string) $data['name']);

        if ($this->blueprintCategoryNameTaken($name, $industryKey, $publishedGlobal)) {
            return $this->failure(
                code: 'category.exists',
                message: $publishedGlobal
                    ? 'A category with this name already exists as a default for all businesses.'
                    : 'A category with this name already exists for this business type.',
                status: 422,
            );
        }

        $item = DocumentCategory::query()
            ->withoutGlobalScope('organization')
            ->create([
                'organization_id' => null,
                'business_type' => $industryKey,
                'name' => $name,
                'position' => (int) ($data['position'] ?? 0),
                'status' => (string) ($data['status'] ?? 'active'),
                'published_to_all_businesses' => $publishedGlobal,
                'visible_to_tenants' => false,
                'created_by_id' => $request->user()?->id,
                'updated_by_id' => $request->user()?->id,
            ]);

        return $this->success(data: new DocumentCategoryResource($item), status: 201);
    }

    public function updateCategory(Request $request, DocumentCategory $category): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($category->organization_id !== null) {
            return $this->failure(
                code: 'category.not_default',
                message: 'Only default platform categories can be edited here.',
                status: 422,
            );
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'status' => ['sometimes', 'string', 'in:active,inactive'],
            'published_to_all_businesses' => ['sometimes', 'boolean'],
            'visible_to_tenants' => ['sometimes', 'boolean'],
        ]);

        $statusBefore = (string) $category->status;
        $positionBefore = (int) $category->position;
        $nameBefore = (string) $category->name;
        $publishedBefore = (bool) $category->published_to_all_businesses;
        $visibleBefore = (bool) $category->visible_to_tenants;

        $nextName = isset($data['name']) ? trim((string) $data['name']) : (string) $category->name;
        $nextPublished = array_key_exists('published_to_all_businesses', $data)
            ? (bool) $data['published_to_all_businesses']
            : (bool) $category->published_to_all_businesses;
        $nextVisible = array_key_exists('visible_to_tenants', $data)
            ? (bool) $data['visible_to_tenants']
            : (bool) $category->visible_to_tenants;
        $industryKey = (string) $category->business_type;

        if ($this->blueprintCategoryNameTaken($nextName, $industryKey, $nextPublished, (int) $category->getKey())) {
            return $this->failure(
                code: 'category.exists',
                message: $nextPublished
                    ? 'A category with this name already exists as a default for all businesses.'
                    : 'A category with this name already exists for this business type.',
                status: 422,
            );
        }

        $category->fill([
            'name' => $nextName,
            'position' => $data['position'] ?? $category->position,
            'status' => $data['status'] ?? $category->status,
            'published_to_all_businesses' => $nextPublished,
            'visible_to_tenants' => $nextVisible,
            'updated_by_id' => $request->user()?->id,
        ]);
        $category->save();

        $businessType = (string) $category->business_type;
        $statusAfter = (string) $category->status;
        $positionAfter = (int) $category->position;
        $nameAfter = (string) $category->name;
        $visibleAfter = (bool) $category->visible_to_tenants;

        if (! $visibleBefore && $visibleAfter) {
            $this->notifyTenantAdminsOfBlueprintCategoryChange->notify($businessType, 'released', $nameAfter);
        } elseif ($visibleAfter) {
            if ($statusBefore === 'active' && $statusAfter === 'inactive') {
                $this->notifyTenantAdminsOfBlueprintCategoryChange->notify($businessType, 'archived', $nameAfter);
            } elseif (
                $nameBefore !== $nameAfter
                || $statusBefore !== $statusAfter
                || $positionBefore !== $positionAfter
                || $publishedBefore !== $nextPublished
            ) {
                $this->notifyTenantAdminsOfBlueprintCategoryChange->notify($businessType, 'updated', $nameAfter);
            }
        }

        $category->setAttribute(
            'linked_documents_count',
            $this->categoryUsageCount((string) $category->business_type, (string) $category->name),
        );

        return $this->success(data: new DocumentCategoryResource($category));
    }

    public function destroyCategory(Request $request, DocumentCategory $category): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($category->organization_id !== null) {
            return $this->failure(
                code: 'category.not_default',
                message: 'Only default platform categories can be deleted here.',
                status: 422,
            );
        }

        $linkedCount = $this->categoryUsageCount((string) $category->business_type, (string) $category->name);
        if ($linkedCount > 0) {
            return $this->failure(
                code: 'category.in_use',
                message: 'This category cannot be deleted while it is linked to documents or requests.',
                status: 422,
                details: ['linked_documents_count' => $linkedCount],
            );
        }

        $businessType = (string) $category->business_type;
        $categoryName = (string) $category->name;

        $category->delete();

        $this->notifyTenantAdminsOfBlueprintCategoryChange->notify($businessType, 'deleted', $categoryName);

        return $this->success(data: ['deleted' => true]);
    }

    public function documents(Request $request): JsonResponse
    {
        $this->abortUnlessCanRead($request);

        $industry = trim((string) $request->query('industry', ''));
        $items = $this->blueprintDocumentsQuery($industry)->get();

        return $this->success(data: ['items' => DocumentLibraryItemResource::collection($items)]);
    }

    /**
     * @return Builder<DocumentLibraryItem>
     */
    private function blueprintDocumentsQuery(string $businessTypeKey): Builder
    {
        $query = DocumentLibraryItem::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->orderBy('category')
            ->orderBy('position')
            ->orderBy('name');

        if ($businessTypeKey !== '') {
            $query->where(function ($q) use ($businessTypeKey): void {
                $q->where(function ($scoped) use ($businessTypeKey): void {
                    $scoped->where('business_type', $businessTypeKey)
                        ->where('published_to_all_businesses', false);
                })->orWhere('published_to_all_businesses', true);
            });
        }

        return $query;
    }

    public function storeDocument(Request $request): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        $data = $request->validate([
            'industry' => [
                'required',
                'string',
                'max:64',
                Rule::exists(PlatformIndustry::class, 'key')->where(
                    static fn ($query) => $query->where('is_active', true)
                        ->where('status', PlatformIndustry::STATUS_ACTIVE)
                ),
            ],
            'name' => ['required', 'string', 'max:180'],
            'category' => ['sometimes', 'nullable', 'string', 'max:120'],
            'default_description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'accepted_formats' => ['sometimes', 'array'],
            'accepted_formats.*' => ['string', 'in:pdf,jpg,jpeg,png,docx,doc,xlsx'],
            'max_size_mb' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'published_to_all_businesses' => ['sometimes', 'boolean'],
        ]);

        $industry = (string) $data['industry'];
        $publishedGlobal = (bool) ($data['published_to_all_businesses'] ?? false);
        $name = trim((string) $data['name']);

        if ($this->blueprintDocumentNameTaken($name, $industry, $publishedGlobal)) {
            return $this->failure(
                code: 'document.exists',
                message: $publishedGlobal
                    ? 'A default document with this name already exists for all business types.'
                    : 'A default document with this name already exists for this business type.',
                status: 422,
            );
        }

        $category = isset($data['category']) ? (string) $data['category'] : null;
        if ($category !== null && $category !== '') {
            if (! $this->blueprintDocumentCategoryExists($category, $industry, $publishedGlobal)) {
                return $this->failure(
                    code: 'document.category_not_found',
                    message: $publishedGlobal
                        ? 'Category must be a platform default that applies to all business types.'
                        : 'Category must exist for the selected business type.',
                    status: 422,
                );
            }
        }

        $item = DocumentLibraryItem::query()
            ->withoutGlobalScope('organization')
            ->create([
                'organization_id' => null,
                'business_type' => $industry,
                'name' => $name,
                'category' => $data['category'] ?? null,
                'default_description' => $data['default_description'] ?? null,
                'accepted_formats' => $data['accepted_formats'] ?? ['pdf', 'jpg', 'png', 'docx'],
                'max_size_mb' => (int) ($data['max_size_mb'] ?? 20),
                'position' => (int) ($data['position'] ?? 0),
                'status' => 'active',
                'published_to_all_businesses' => $publishedGlobal,
                'applies_to_primary' => true,
                'applies_to_secondary' => false,
                'created_by_id' => $request->user()?->id,
                'updated_by_id' => $request->user()?->id,
            ]);

        $this->notifyTenantAdminsOfBlueprintDocumentChange->notify(
            (bool) $item->published_to_all_businesses,
            (string) $item->business_type,
            'created',
            (string) $item->name,
        );

        return $this->success(data: new DocumentLibraryItemResource($item), status: 201);
    }

    public function updateDocument(Request $request, DocumentLibraryItem $document): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($document->organization_id !== null) {
            return $this->failure(
                code: 'document.not_default',
                message: 'Only default platform documents can be edited here.',
                status: 422,
            );
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:180'],
            'category' => ['sometimes', 'nullable', 'string', 'max:120'],
            'default_description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'status' => ['sometimes', 'string', 'in:active,inactive'],
            'published_to_all_businesses' => ['sometimes', 'boolean'],
        ]);

        $nameBefore = (string) $document->name;
        $categoryBefore = $document->category;
        $positionBefore = (int) $document->position;
        $statusBefore = (string) $document->status;
        $publishedBefore = (bool) ($document->published_to_all_businesses ?? false);
        $descriptionBefore = $document->default_description;

        $industry = (string) $document->business_type;
        $nextPublished = array_key_exists('published_to_all_businesses', $data)
            ? (bool) $data['published_to_all_businesses']
            : (bool) ($document->published_to_all_businesses ?? false);

        $nameAfter = isset($data['name']) ? trim((string) $data['name']) : (string) $document->name;

        if ($this->blueprintDocumentNameTaken($nameAfter, $industry, $nextPublished, (int) $document->getKey())) {
            return $this->failure(
                code: 'document.exists',
                message: $nextPublished
                    ? 'A default document with this name already exists for all business types.'
                    : 'A default document with this name already exists for this business type.',
                status: 422,
            );
        }

        $category = array_key_exists('category', $data) ? (string) ($data['category'] ?? '') : null;
        $categoryAfter = $category !== null ? ($category !== '' ? $category : null) : $document->category;
        if ($categoryAfter !== null && $categoryAfter !== '') {
            if (! $this->blueprintDocumentCategoryExists($categoryAfter, $industry, $nextPublished)) {
                return $this->failure(
                    code: 'document.category_not_found',
                    message: $nextPublished
                        ? 'Category must be a platform default that applies to all business types.'
                        : 'Category must exist for the selected business type.',
                    status: 422,
                );
            }
        }

        $document->fill([
            'name' => $nameAfter,
            'category' => $category !== null ? ($category !== '' ? $category : null) : $document->category,
            'default_description' => $data['default_description'] ?? $document->default_description,
            'position' => $data['position'] ?? $document->position,
            'status' => $data['status'] ?? $document->status,
            'published_to_all_businesses' => array_key_exists('published_to_all_businesses', $data)
                ? $nextPublished
                : $document->published_to_all_businesses,
            'updated_by_id' => $request->user()?->id,
            'max_size_mb' => 20,
        ]);
        $document->save();

        $businessType = (string) $document->business_type;
        $publishedAfter = (bool) ($document->published_to_all_businesses ?? false);
        $statusAfter = (string) $document->status;
        $nameAfter = (string) $document->name;
        $categoryAfter = $document->category;
        $positionAfter = (int) $document->position;
        $descriptionAfter = $document->default_description;

        if ($statusBefore === 'active' && $statusAfter === 'inactive') {
            $this->notifyTenantAdminsOfBlueprintDocumentChange->notify(
                $publishedAfter,
                $businessType,
                'archived',
                $nameAfter,
            );
        } elseif (
            $nameBefore !== $nameAfter
            || $categoryBefore !== $categoryAfter
            || $positionBefore !== $positionAfter
            || $publishedBefore !== $publishedAfter
            || $descriptionBefore !== $descriptionAfter
            || ($statusBefore === 'inactive' && $statusAfter === 'active')
        ) {
            $this->notifyTenantAdminsOfBlueprintDocumentChange->notify(
                $publishedAfter,
                $businessType,
                'updated',
                $nameAfter,
            );
        }

        return $this->success(data: new DocumentLibraryItemResource($document));
    }

    public function destroyDocument(Request $request, DocumentLibraryItem $document): JsonResponse
    {
        $this->abortUnlessCanManage($request);

        if ($document->organization_id !== null) {
            return $this->failure(
                code: 'document.not_default',
                message: 'Only default platform documents can be deleted here.',
                status: 422,
            );
        }

        $linkedCount = $this->documentUsageCount($document);
        if ($linkedCount > 0) {
            return $this->failure(
                code: 'document.in_use',
                message: 'This document cannot be deleted while it is linked to templates or requests.',
                status: 422,
                details: ['linked_usages' => $linkedCount],
            );
        }

        $publishedGlobal = (bool) ($document->published_to_all_businesses ?? false);
        $businessType = (string) $document->business_type;
        $documentName = (string) $document->name;

        $document->delete();

        $this->notifyTenantAdminsOfBlueprintDocumentChange->notify(
            $publishedGlobal,
            $businessType,
            'deleted',
            $documentName,
        );

        return $this->success(data: ['deleted' => true]);
    }

    private function blueprintDocumentNameTaken(
        string $name,
        string $industryKey,
        bool $publishedGlobal,
        ?int $exceptDocumentId = null,
    ): bool {
        $normalized = mb_strtolower(trim($name));
        $q = DocumentLibraryItem::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->whereRaw('LOWER(name) = ?', [$normalized]);

        if ($publishedGlobal) {
            $q->where('published_to_all_businesses', true);
        } else {
            $q->where('business_type', $industryKey)
                ->where('published_to_all_businesses', false);
        }

        if ($exceptDocumentId !== null) {
            $q->whereKeyNot($exceptDocumentId);
        }

        return $q->exists();
    }

    private function blueprintDocumentCategoryExists(
        string $categoryName,
        string $industryKey,
        bool $publishedGlobal,
    ): bool {
        return DocumentCategory::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->where('name', $categoryName)
            ->where(function ($q) use ($industryKey, $publishedGlobal): void {
                if ($publishedGlobal) {
                    $q->where('published_to_all_businesses', true);
                } else {
                    $q->where('business_type', $industryKey)
                        ->where('published_to_all_businesses', false);
                }
            })
            ->exists();
    }

    private function categoryUsageCount(string $businessType, string $categoryName): int
    {
        $libraryCount = DocumentLibraryItem::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->where('category', $categoryName)
            ->where(function ($q) use ($businessType): void {
                $q->where(function ($scoped) use ($businessType): void {
                    $scoped->where('business_type', $businessType)
                        ->where('published_to_all_businesses', false);
                })->orWhere('published_to_all_businesses', true);
            })
            ->count();

        $templateCount = TemplateDocument::query()
            ->where('category', $categoryName)
            ->whereHas('template', static function ($q) use ($businessType): void {
                $q->withoutGlobalScope('organization')
                    ->where('business_type', $businessType);
            })
            ->count();

        $requestCount = Document::query()
            ->where('category', $categoryName)
            ->whereHas('request.organization', static function ($q) use ($businessType): void {
                $q->where('business_type', $businessType);
            })
            ->count();

        return $libraryCount + $templateCount + $requestCount;
    }

    private function documentUsageCount(DocumentLibraryItem $document): int
    {
        $businessType = (string) $document->business_type;
        $name = (string) $document->name;
        $category = (string) ($document->category ?? '');

        $templateCount = TemplateDocument::query()
            ->where('name', $name)
            ->when($category !== '', fn ($q) => $q->where('category', $category))
            ->whereHas('template', static function ($q) use ($businessType): void {
                $q->withoutGlobalScope('organization')
                    ->where('business_type', $businessType);
            })
            ->count();

        $requestCount = Document::query()
            ->where('name', $name)
            ->when($category !== '', fn ($q) => $q->where('category', $category))
            ->whereHas('request.organization', static function ($q) use ($businessType): void {
                $q->where('business_type', $businessType);
            })
            ->count();

        return $templateCount + $requestCount;
    }

    /**
     * @return array<string, mixed>
     */
    private function industryPayload(PlatformIndustry $industry): array
    {
        $count = Template::query()
            ->withoutGlobalScope('organization')
            ->whereNull('organization_id')
            ->where('business_type', $industry->key)
            ->count();

        $status = $industry->status === PlatformIndustry::STATUS_ARCHIVED
            ? PlatformIndustry::STATUS_ARCHIVED
            : PlatformIndustry::STATUS_ACTIVE;

        return [
            'id' => (string) $industry->uuid,
            'key' => (string) $industry->key,
            'label' => (string) $industry->label,
            'position' => (int) $industry->position,
            'is_active' => (bool) $industry->is_active,
            'status' => $status,
            'template_count' => $count,
        ];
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
