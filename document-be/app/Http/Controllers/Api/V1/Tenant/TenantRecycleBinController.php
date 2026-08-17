<?php

namespace App\Http\Controllers\Api\V1\Tenant;

use App\Domain\Enums\AppPermission;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\RecycleBin\RestoreRecycleBinItemRequest;
use App\Models\DocumentRequest;
use App\Models\Template;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Lists soft-deleted org resources and allows restore or permanent (force) delete.
 */
final class TenantRecycleBinController
{
    use ApiResponse;

    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $user?->can(AppPermission::RecycleBinView->value) ?: abort(403);
        $orgId = (int) $user->organization_id;
        if ($orgId < 1) {
            return $this->success(data: ['items' => [], 'meta' => $this->emptyMeta()]);
        }

        $retention = max(1, (int) config('smartdocs.recycle_bin.retention_days', 60));

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 20)));
        $page = (int) max(1, (int) $request->query('page', 1));

        $typeFilter = trim((string) $request->query('type', 'all'));
        if (! in_array($typeFilter, ['all', 'document_request', 'template'], true)) {
            $typeFilter = 'all';
        }

        $rows = $this->collectTrashed(
            $orgId,
            $typeFilter,
            (string) $request->query('q', ''),
        );

        $items = $rows
            ->sortByDesc(function (object $o): int {
                return (int) ($o->sort_ts ?? 0);
            })
            ->values();

        $total = $items->count();
        $lastPage = (int) max(1, (int) ceil($total / $perPage));
        $offset = ($page - 1) * $perPage;
        $slice = $items->slice($offset, $perPage);

        $out = $slice->map(function (object $o) use ($retention): array {
            $d = $o->deleted_at_instance ?? null;
            if ($d !== null) {
                $d = $d->toImmutable();
            }
            $purge = $d !== null ? $d->addDays($retention) : null;

            return [
                'id' => (string) $o->id,
                'type' => (string) $o->bin_type,
                'name' => (string) $o->name,
                'deleted_at' => $d?->toIso8601String(),
                'permanent_purge_at' => $purge?->toIso8601String(),
                'deleted_by' => $o->deletedByUser
                    ? [
                        'id' => $o->deletedByUser->uuid,
                        'name' => $o->deletedByUser->name,
                        'email' => $o->deletedByUser->email,
                    ]
                    : null,
            ];
        })->values()->all();

        return $this->success(data: [
            'items' => $out,
            'meta' => [
                'retention_days' => $retention,
                'current_page' => $page,
                'per_page' => $perPage,
                'last_page' => $lastPage,
                'total' => $total,
            ],
        ]);
    }

    public function restore(RestoreRecycleBinItemRequest $form): JsonResponse
    {
        $user = $form->user();
        $user?->can(AppPermission::RecycleBinView->value) ?: abort(403);

        $t = (string) $form->input('type');
        $id = (string) $form->input('id');

        if ($t === 'document_request') {
            $m = $this->findTrashedRequest($id, (int) $user->organization_id);
            if ($m === null) {
                return $this->notFound();
            }
            $user?->can('restore', $m) ?: abort(403);
            $m->restore();
            $m->update(['deleted_by_id' => null]);

            $this->auditLogger->log(
                AuditAction::RecycleBinItemRestored,
                $user,
                entityType: DocumentRequest::class,
                entityId: $m->id,
                afterState: ['name' => $m->primary_applicant_name, 'applicant' => $m->primary_applicant_name],
            );

            return $this->success(data: ['restored' => true, 'type' => 'document_request', 'id' => $m->uuid]);
        }

        $m = $this->findTrashedTemplate($id, (int) $user->organization_id);
        if ($m === null) {
            return $this->notFound();
        }
        $user?->can('restore', $m) ?: abort(403);
        $m->restore();
        $m->update(['deleted_by_id' => null]);

        $this->auditLogger->log(
            AuditAction::RecycleBinItemRestored,
            $user,
            entityType: Template::class,
            entityId: $m->id,
            afterState: ['name' => $m->name],
        );

        return $this->success(data: ['restored' => true, 'type' => 'template', 'id' => $m->uuid]);
    }

    public function destroy(Request $request, string $type, string $uuid): JsonResponse
    {
        $user = $request->user();
        if (! $user?->can(AppPermission::RecycleBinPurge->value)) {
            abort(403);
        }
        if (! in_array($type, ['document-requests', 'templates'], true)) {
            return $this->notFound();
        }
        if ($type === 'document-requests') {
            $m = $this->findTrashedRequest($uuid, (int) $user->organization_id);
            if ($m === null) {
                return $this->notFound();
            }
            $user->can('delete', $m) ?: abort(403);
            $this->auditLogger->log(
                AuditAction::RecycleBinItemPurged,
                $user,
                entityType: DocumentRequest::class,
                entityId: $m->id,
                beforeState: [
                    'primary_applicant_name' => $m->primary_applicant_name,
                ],
            );
            $m->forceDelete();
        } else {
            $m = $this->findTrashedTemplate($uuid, (int) $user->organization_id);
            if ($m === null) {
                return $this->notFound();
            }
            $user->can('delete', $m) ?: abort(403);
            $this->auditLogger->log(
                AuditAction::RecycleBinItemPurged,
                $user,
                entityType: Template::class,
                entityId: $m->id,
                beforeState: [
                    'name' => $m->name,
                ],
            );
            $m->forceDelete();
        }

        return $this->success(data: ['purged' => true]);
    }

    /**
     * @return Collection<int, object>
     */
    private function collectTrashed(
        int $orgId,
        string $typeFilter,
        string $q,
    ): Collection {
        $qLike = $q === '' ? null : '%'.addcslashes($q, '%_\\').'%';
        $out = collect();

        if ($typeFilter === 'all' || $typeFilter === 'document_request') {
            $q1 = DocumentRequest::onlyTrashed()
                ->where('organization_id', $orgId)
                ->with('deletedBy');

            if ($qLike) {
                $q1->where(function ($b) use ($qLike): void {
                    $b->where('primary_applicant_name', 'like', $qLike)
                        ->orWhere('primary_applicant_email', 'like', $qLike)
                        ->orWhere('uuid', 'like', $qLike);
                });
            }

            foreach ($q1->get() as $r) {
                $out->push($this->wrapRequest($r));
            }
        }

        if ($typeFilter === 'all' || $typeFilter === 'template') {
            $q2 = Template::onlyTrashed()
                ->where('organization_id', $orgId)
                ->with('deletedBy');

            if ($qLike) {
                $q2->where(function ($b) use ($qLike): void {
                    $b->where('name', 'like', $qLike)
                        ->orWhere('slug', 'like', $qLike)
                        ->orWhere('uuid', 'like', $qLike);
                });
            }

            foreach ($q2->get() as $r) {
                $out->push($this->wrapTemplate($r));
            }
        }

        return $out;
    }

    private function findTrashedRequest(string $uuid, int $orgId): ?DocumentRequest
    {
        return DocumentRequest::onlyTrashed()
            ->where('uuid', $uuid)
            ->where('organization_id', $orgId)
            ->first();
    }

    private function findTrashedTemplate(string $uuid, int $orgId): ?Template
    {
        return Template::onlyTrashed()
            ->where('uuid', $uuid)
            ->where('organization_id', $orgId)
            ->first();
    }

    private function wrapRequest(DocumentRequest $r): object
    {
        $name = (string) $r->primary_applicant_name;
        if ($r->template_name) {
            $name .= ' — '.$r->template_name;
        }
        if ($r->state) {
            $name .= ' ['.((string) $r->state).']';
        }

        return (object) [
            'id' => $r->uuid,
            'bin_type' => 'document_request',
            'name' => $name,
            'sort_ts' => $r->deleted_at?->getTimestamp() ?? 0,
            'deleted_at_instance' => $r->deleted_at?->toImmutable(),
            'deletedByUser' => $r->deletedBy,
        ];
    }

    private function wrapTemplate(Template $r): object
    {
        return (object) [
            'id' => $r->uuid,
            'bin_type' => 'template',
            'name' => (string) $r->name,
            'sort_ts' => $r->deleted_at?->getTimestamp() ?? 0,
            'deleted_at_instance' => $r->deleted_at?->toImmutable(),
            'deletedByUser' => $r->deletedBy,
        ];
    }

    private function emptyMeta(): array
    {
        return [
            'retention_days' => (int) config('smartdocs.recycle_bin.retention_days', 60),
            'current_page' => 1,
            'per_page' => 20,
            'last_page' => 1,
            'total' => 0,
        ];
    }

    private function notFound(): JsonResponse
    {
        return $this->failure(
            code: 'recycle_bin.not_found',
            message: 'That item is not in the recycle bin, or is no longer available.',
            status: 404,
        );
    }
}
