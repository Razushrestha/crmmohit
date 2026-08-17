<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Api\ApiResponse;
use App\Models\ComplianceAlert;
use App\Models\ComplianceAlertNote;
use App\Models\Organization;
use App\Models\User;
use App\Services\Compliance\ComplianceAlertAutomationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

final class PlatformComplianceAlertController
{
    use ApiResponse;

    public function __construct(
        private readonly ComplianceAlertAutomationService $alertAutomation,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorizeAuditRead($request);

        $this->alertAutomation->syncFromAuditSignals(false);

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));

        $q = ComplianceAlert::query()
            ->with([
                'organization:id,uuid,name',
                'assignee:id,uuid,name,email',
            ]);

        $severity = trim((string) $request->query('severity', ''));
        if ($severity !== '' && in_array($severity, ComplianceAlert::SEVERITIES, true)) {
            $q->where('severity', $severity);
        }

        $status = trim((string) $request->query('status', ''));
        if ($status !== '' && in_array($status, ComplianceAlert::STATUSES, true)) {
            $q->where('status', $status);
        }

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $needle = '%'.addcslashes($search, '%_\\').'%';
            $q->where(function ($scope) use ($needle): void {
                $scope->where('title', 'like', $needle)
                    ->orWhere('description', 'like', $needle)
                    ->orWhereHas('organization', static fn ($org) => $org->where('name', 'like', $needle));
            });
        }

        $orgUuid = trim((string) $request->query('organization', ''));
        if ($orgUuid !== '' && Str::isUuid($orgUuid)) {
            $orgId = Organization::query()->where('uuid', $orgUuid)->value('id');
            if ($orgId) {
                $q->where('organization_id', $orgId);
            } else {
                $q->whereRaw('0 = 1');
            }
        }

        $paginator = $q->orderByDesc('id')->paginate($perPage)->withQueryString();

        return $this->success(data: [
            'items' => array_map(fn (ComplianceAlert $alert): array => $this->serializeAlert($alert), $paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:8000'],
            'severity' => ['required', 'string', Rule::in(ComplianceAlert::SEVERITIES)],
            'organization_uuid' => ['nullable', 'uuid'],
        ]);

        $orgId = null;
        if (! empty($validated['organization_uuid'])) {
            $orgId = Organization::query()->where('uuid', $validated['organization_uuid'])->value('id');
            abort_if($orgId === null, 422, 'Unknown organization.');
        }

        $alert = ComplianceAlert::query()->create([
            'organization_id' => $orgId,
            'rule_code' => 'manual',
            'severity' => $validated['severity'],
            'status' => ComplianceAlert::STATUS_OPEN,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'metadata' => ['source' => 'manual'],
        ]);

        return $this->success(data: $this->serializeAlert($alert->fresh(['organization', 'assignee'])));
    }

    public function update(Request $request, string $uuid): JsonResponse
    {
        $this->authorizeManage($request);

        $alert = ComplianceAlert::query()->where('uuid', $uuid)->firstOrFail();

        $validated = $request->validate([
            'status' => ['sometimes', 'string', Rule::in(ComplianceAlert::STATUSES)],
            'severity' => ['sometimes', 'string', Rule::in(ComplianceAlert::SEVERITIES)],
            'assigned_platform_user_uuid' => ['nullable', 'uuid'],
            'resolution_note' => ['nullable', 'string', 'max:8000'],
        ]);

        if (array_key_exists('assigned_platform_user_uuid', $validated)) {
            $assigneeId = null;
            if ($validated['assigned_platform_user_uuid'] !== null) {
                $assigneeId = User::query()
                    ->where('uuid', $validated['assigned_platform_user_uuid'])
                    ->where('is_platform', true)
                    ->value('id');
                abort_if($assigneeId === null, 422, 'Assignee must be an active platform operator.');
            }
            $alert->assigned_platform_user_id = $assigneeId;
        }

        if (isset($validated['status'])) {
            $alert->status = $validated['status'];
            if ($validated['status'] === ComplianceAlert::STATUS_RESOLVED) {
                $alert->resolved_at = now();
                $alert->resolved_by_platform_user_id = $request->user()?->id;
            } else {
                $alert->resolved_at = null;
                $alert->resolved_by_platform_user_id = null;
            }
        }

        if (isset($validated['severity'])) {
            $alert->severity = $validated['severity'];
        }

        if (array_key_exists('resolution_note', $validated)) {
            $alert->resolution_note = $validated['resolution_note'];
        }

        $alert->save();

        return $this->success(data: $this->serializeAlert($alert->fresh(['organization', 'assignee', 'resolver'])));
    }

    public function storeNote(Request $request, string $uuid): JsonResponse
    {
        $this->authorizeManage($request);

        $alert = ComplianceAlert::query()->where('uuid', $uuid)->firstOrFail();

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:8000'],
        ]);

        $note = ComplianceAlertNote::query()->create([
            'compliance_alert_id' => $alert->id,
            'author_platform_user_id' => $request->user()->id,
            'body' => $validated['body'],
        ]);

        return $this->success(data: [
            'id' => (string) $note->uuid,
            'body' => $note->body,
            'created_at' => optional($note->created_at)->toIso8601String(),
            'author' => [
                'id' => (string) $request->user()->uuid,
                'name' => (string) $request->user()->name,
                'email' => (string) $request->user()->email,
            ],
        ]);
    }

    public function notes(Request $request, string $uuid): JsonResponse
    {
        $this->authorizeAuditRead($request);

        $alert = ComplianceAlert::query()->where('uuid', $uuid)->firstOrFail();

        $notes = ComplianceAlertNote::query()
            ->with(['author:id,uuid,name,email'])
            ->where('compliance_alert_id', $alert->id)
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->map(static fn (ComplianceAlertNote $note): array => [
                'id' => (string) $note->uuid,
                'body' => $note->body,
                'created_at' => optional($note->created_at)->toIso8601String(),
                'author' => $note->author ? [
                    'id' => (string) $note->author->uuid,
                    'name' => (string) $note->author->name,
                    'email' => (string) $note->author->email,
                ] : null,
            ])
            ->values()
            ->all();

        return $this->success(data: ['items' => $notes]);
    }

    private function serializeAlert(ComplianceAlert $alert): array
    {
        return [
            'id' => (string) $alert->uuid,
            'severity' => $alert->severity,
            'status' => $alert->status,
            'rule_code' => $alert->rule_code,
            'title' => $alert->title,
            'description' => $alert->description,
            'resolution_note' => $alert->resolution_note,
            'metadata' => $alert->metadata,
            'fingerprint' => $alert->fingerprint,
            'resolved_at' => optional($alert->resolved_at)->toIso8601String(),
            'created_at' => optional($alert->created_at)->toIso8601String(),
            'updated_at' => optional($alert->updated_at)->toIso8601String(),
            'organization' => $alert->organization ? [
                'id' => (string) $alert->organization->uuid,
                'name' => (string) $alert->organization->name,
            ] : null,
            'assigned_to' => $alert->assignee ? [
                'id' => (string) $alert->assignee->uuid,
                'name' => (string) $alert->assignee->name,
                'email' => (string) $alert->assignee->email,
            ] : null,
            'resolved_by' => $alert->resolver ? [
                'id' => (string) $alert->resolver->uuid,
                'name' => (string) $alert->resolver->name,
                'email' => (string) $alert->resolver->email,
            ] : null,
        ];
    }

    private function authorizeAuditRead(Request $request): void
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformAuditView->value),
            403,
        );
    }

    private function authorizeManage(Request $request): void
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );
    }
}
