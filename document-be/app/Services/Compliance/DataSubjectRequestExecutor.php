<?php

namespace App\Services\Compliance;

use App\Models\DataSubjectRequest;
use App\Models\DocumentRequest;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DataSubjectRequestExecutor
{
    /**
     * Build machine-readable evidence payload for completed DSAR items.
     *
     * For safety, erasure requests currently return a reviewed execution plan
     * rather than auto-deleting records.
     */
    public function execute(DataSubjectRequest $request): array
    {
        return $request->request_type === DataSubjectRequest::TYPE_ERASURE
            ? $this->buildErasurePlan($request)
            : $this->buildAccessExport($request);
    }

    private function buildAccessExport(DataSubjectRequest $request): array
    {
        $normalizedEmail = Str::lower(trim($request->subject_email));
        $organizationId = (int) $request->organization_id;

        $matchingRequests = DocumentRequest::query()
            ->withoutGlobalScope('organization')
            ->where('organization_id', $organizationId)
            ->where(function ($query) use ($normalizedEmail): void {
                $query
                    ->whereRaw('LOWER(primary_applicant_email) = ?', [$normalizedEmail])
                    ->orWhereRaw('LOWER(secondary_applicant_email) = ?', [$normalizedEmail]);
            })
            ->withCount('documents')
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        $matchingUsers = User::query()
            ->withoutGlobalScope('organization')
            ->where('organization_id', $organizationId)
            ->whereRaw('LOWER(email) = ?', [$normalizedEmail])
            ->orderByDesc('created_at')
            ->limit(25)
            ->get();

        return [
            'kind' => 'access_export',
            'generated_at' => Carbon::now()->toIso8601String(),
            'subject_email' => $normalizedEmail,
            'summary' => [
                'matching_request_count' => $matchingRequests->count(),
                'matching_user_count' => $matchingUsers->count(),
            ],
            'requests' => $matchingRequests->map(fn (DocumentRequest $item): array => [
                'request_uuid' => $item->uuid,
                'state' => (string) $item->state,
                'template_name' => $item->template_name,
                'created_at' => optional($item->created_at)->toIso8601String(),
                'due_at' => optional($item->due_at)->toIso8601String(),
                'documents_count' => (int) $item->documents_count,
            ])->values()->all(),
            'users' => $matchingUsers->map(fn (User $item): array => [
                'user_uuid' => $item->uuid,
                'name' => $item->name,
                'email' => $item->email,
                'created_at' => optional($item->created_at)->toIso8601String(),
            ])->values()->all(),
        ];
    }

    private function buildErasurePlan(DataSubjectRequest $request): array
    {
        $normalizedEmail = Str::lower(trim($request->subject_email));
        $organizationId = (int) $request->organization_id;

        $matchingRequests = DocumentRequest::query()
            ->withoutGlobalScope('organization')
            ->where('organization_id', $organizationId)
            ->where(function ($query) use ($normalizedEmail): void {
                $query
                    ->whereRaw('LOWER(primary_applicant_email) = ?', [$normalizedEmail])
                    ->orWhereRaw('LOWER(secondary_applicant_email) = ?', [$normalizedEmail]);
            })
            ->select(['id', 'uuid'])
            ->get();

        $matchingUsers = User::query()
            ->withoutGlobalScope('organization')
            ->where('organization_id', $organizationId)
            ->whereRaw('LOWER(email) = ?', [$normalizedEmail])
            ->select(['id', 'uuid'])
            ->get();

        $documentFileCount = DB::table('documents')
            ->whereIn('request_id', $matchingRequests->pluck('id'))
            ->count();

        return [
            'kind' => 'erasure_plan',
            'generated_at' => Carbon::now()->toIso8601String(),
            'subject_email' => $normalizedEmail,
            'preview_only' => true,
            'manual_actions_required' => [
                'review_legal_hold_status',
                'review_external_processor_deletions',
                'confirm_backup_purge_window',
            ],
            'summary' => [
                'matching_request_count' => $matchingRequests->count(),
                'matching_user_count' => $matchingUsers->count(),
                'linked_document_records_count' => (int) $documentFileCount,
            ],
            'request_uuids' => $matchingRequests->pluck('uuid')->values()->all(),
            'user_uuids' => $matchingUsers->pluck('uuid')->values()->all(),
        ];
    }
}
