<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Domain\Enums\AppPermission;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Models\AuditLog;
use App\Models\ComplianceConsentRecord;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class PlatformComplianceConsentRecordController
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformAuditView->value),
            403,
        );

        $perPage = (int) min(100, max(1, (int) $request->query('per_page', 50)));

        $q = ComplianceConsentRecord::query()->with(['organization:id,uuid,name']);

        $status = trim((string) $request->query('status', ''));
        if ($status === 'active') {
            $q->whereNull('revoked_at');
        } elseif ($status === 'revoked') {
            $q->whereNotNull('revoked_at');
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
            'items' => array_map(fn (ComplianceConsentRecord $row): array => $this->serialize($row), $paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    public function syncFromAudit(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $inserted = 0;

        AuditLog::query()
            ->where('action', AuditAction::PortalConsentRecorded->value)
            ->whereNotNull('organization_id')
            ->orderBy('id')
            ->chunkById(200, function ($logs) use (&$inserted): void {
                foreach ($logs as $log) {
                    /** @var AuditLog $log */
                    $exists = ComplianceConsentRecord::query()
                        ->where('source_audit_log_id', $log->id)
                        ->exists();
                    if ($exists) {
                        continue;
                    }

                    $meta = $log->metadata ?? [];
                    $after = $log->after_state ?? [];

                    ComplianceConsentRecord::query()->create([
                        'organization_id' => $log->organization_id,
                        'source_audit_log_id' => $log->id,
                        'consent_type' => 'privacy_terms',
                        'legal_version' => $meta['legal_version'] ?? 'portal-default',
                        'method' => 'web_checkbox',
                        'request_uuid' => isset($meta['request_uuid']) && Str::isUuid((string) $meta['request_uuid'])
                            ? (string) $meta['request_uuid']
                            : null,
                        'subject_hint' => isset($meta['portal_verified_identifier'])
                            ? Str::limit((string) $meta['portal_verified_identifier'], 500, '')
                            : null,
                        'ip_address' => $log->ip_address,
                        'user_agent' => $log->user_agent,
                        'evidence_sha256' => hash('sha256', implode('|', [
                            (string) $log->uuid,
                            (string) optional($log->created_at)->toIso8601String(),
                            json_encode($after, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '',
                        ])),
                        'metadata' => [
                            'audit_log_uuid' => $log->uuid,
                            'after_state' => $after,
                        ],
                    ]);
                    $inserted++;
                }
            });

        return $this->success(data: ['inserted' => $inserted]);
    }

    public function revoke(Request $request, string $uuid): JsonResponse
    {
        abort_unless(
            $request->user()?->isPlatformOperator() && $request->user()->can(AppPermission::PlatformTenantsManage->value),
            403,
        );

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:2000'],
        ]);

        $record = ComplianceConsentRecord::query()->where('uuid', $uuid)->firstOrFail();

        if ($record->revoked_at !== null) {
            return $this->failure(
                code: 'already_revoked',
                message: 'This consent record was already revoked.',
                status: 422,
            );
        }

        DB::transaction(function () use ($record, $request, $validated): void {
            $record->forceFill([
                'revoked_at' => now(),
                'revoke_reason' => $validated['reason'] ?? null,
                'revoked_by_platform_user_id' => $request->user()->id,
            ])->save();
        });

        return $this->success(data: $this->serialize($record->fresh(['organization'])));
    }

    private function serialize(ComplianceConsentRecord $row): array
    {
        return [
            'id' => (string) $row->uuid,
            'consent_type' => $row->consent_type,
            'legal_version' => $row->legal_version,
            'method' => $row->method,
            'request_uuid' => $row->request_uuid,
            'subject_hint' => $row->subject_hint,
            'ip_address' => $row->ip_address,
            'user_agent' => $row->user_agent,
            'evidence_sha256' => $row->evidence_sha256,
            'metadata' => $row->metadata,
            'revoked_at' => optional($row->revoked_at)->toIso8601String(),
            'revoke_reason' => $row->revoke_reason,
            'created_at' => optional($row->created_at)->toIso8601String(),
            'organization' => $row->organization ? [
                'id' => (string) $row->organization->uuid,
                'name' => (string) $row->organization->name,
            ] : null,
        ];
    }
}
