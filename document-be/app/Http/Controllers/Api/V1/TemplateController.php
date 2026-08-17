<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Templates\ArchiveTemplate;
use App\Actions\Templates\CreateTemplate;
use App\Actions\Templates\DeleteTemplate;
use App\Actions\Templates\DuplicateTemplate;
use App\Actions\Templates\UpdateTemplate;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Templates\StoreTemplateRequest;
use App\Http\Requests\Api\Templates\UpdateTemplateRequest;
use App\Http\Resources\TemplateResource;
use App\Models\Template;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Template CRUD for internal (admin) template management.
 *
 * All reads are filtered by the `BelongsToOrganization` global scope
 * bound in the `tenant.context` middleware, so listings and lookups are
 * automatically org-scoped. Route model binding uses the `uuid` column
 * (see `Template::getRouteKeyName()`).
 */
class TemplateController
{
    use ApiResponse;

    public function __construct(
        private readonly CreateTemplate $createAction,
        private readonly UpdateTemplate $updateAction,
        private readonly ArchiveTemplate $archiveAction,
        private readonly DuplicateTemplate $duplicateAction,
        private readonly DeleteTemplate $deleteAction,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $request->user()->can('viewAny', Template::class) ?: abort(403);

        $orgId = (int) ($request->user()->organization_id ?? 0);
        $query = Template::query()
            ->withoutGlobalScope('organization')
            ->where(function ($q) use ($orgId): void {
                $q->where('organization_id', $orgId)
                    ->orWhereNull('organization_id');
            })
            ->with(['documents.libraryItem'])
            ->withCount('requests');

        // All org members see the full template library for their tenant. The optional
        // `templates.business_type` field is for labeling/defaults only, not for hiding rows.

        if ($request->boolean('include_archived') === false) {
            $query->whereNull('archived_at');
        }

        if ($search = $request->query('q')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $templates = $query->orderBy('name')->paginate(
            perPage: min((int) $request->query('per_page', 25), 100),
        );

        return $this->success(
            data: TemplateResource::collection($templates),
            meta: [
                'current_page' => $templates->currentPage(),
                'last_page' => $templates->lastPage(),
                'total' => $templates->total(),
                'per_page' => $templates->perPage(),
            ],
        );
    }

    public function show(Template $template): JsonResponse
    {
        if ($template->organization_id === null) {
            abort_unless($this->isInternal(auth()->user()), 403);
        }
        auth()->user()->can('view', $template) ?: abort(403);

        $template->load(['documents.libraryItem'])->loadCount('requests');

        return $this->success(data: new TemplateResource($template));
    }

    public function store(StoreTemplateRequest $request): JsonResponse
    {
        $payload = $request->validated();

        $template = $this->createAction->execute(
            actor: $request->user(),
            name: $payload['name'],
            description: $payload['description'] ?? null,
            defaultDueDays: (int) $payload['default_due_days'],
            reminderSchedule: $payload['reminder_schedule'] ?? null,
            reminderChannels: $payload['reminder_channels'] ?? null,
            documents: $payload['documents'],
        );

        return $this->success(data: new TemplateResource($template), status: 201);
    }

    public function update(UpdateTemplateRequest $request, Template $template): JsonResponse
    {
        if ($template->organization_id === null) {
            return $this->failure(
                code: 'template.default_protected',
                message: 'Default platform templates are read-only for tenant admins.',
                status: 422,
            );
        }
        $payload = $request->validated();

        $template = $this->updateAction->execute(
            actor: $request->user(),
            template: $template,
            name: $payload['name'],
            description: $payload['description'] ?? null,
            defaultDueDays: (int) $payload['default_due_days'],
            reminderSchedule: $payload['reminder_schedule'] ?? null,
            reminderChannels: $payload['reminder_channels'] ?? null,
            documents: $payload['documents'],
        );

        return $this->success(data: new TemplateResource($template));
    }

    public function archive(Request $request, Template $template): JsonResponse
    {
        if ($template->organization_id === null) {
            return $this->failure(
                code: 'template.default_protected',
                message: 'Default platform templates cannot be archived from tenant scope.',
                status: 422,
            );
        }
        $request->user()->can('archive', $template) ?: abort(403);

        $template = $this->archiveAction->execute(
            actor: $request->user(),
            template: $template,
        );

        return $this->success(data: new TemplateResource($template));
    }

    public function duplicate(Request $request, Template $template): JsonResponse
    {
        $request->user()->can('create', Template::class) ?: abort(403);

        $copy = $this->duplicateAction->execute(
            actor: $request->user(),
            template: $template,
        );

        return $this->success(data: new TemplateResource($copy), status: 201);
    }

    public function destroy(Request $request, Template $template): JsonResponse
    {
        if ($template->organization_id === null) {
            return $this->failure(
                code: 'template.default_protected',
                message: 'Default platform templates cannot be deleted from tenant scope.',
                status: 422,
            );
        }
        $request->user()->can('delete', $template) ?: abort(403);
        $this->deleteAction->execute(actor: $request->user(), template: $template);

        return $this->success(data: ['deleted' => true]);
    }

    private function isInternal($user): bool
    {
        return $user !== null && $user->hasAnyRole(['admin', 'broker', 'operations']);
    }
}
