<?php

namespace App\Console\Commands;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Domain\Requests\States\Archived;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\Expired;
use App\Domain\Requests\States\Rejected;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Services\Audit\AuditLogger;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class ApplyRequestRetention extends Command
{
    protected $signature = 'requests:apply-retention';

    protected $description = 'Apply organization retention profiles to terminal document requests.';

    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {
        parent::__construct();
    }

    public function handle(): int
    {
        $profiles = (array) config('smartdocs.retention.profiles', []);
        $defaultProfile = (string) config('smartdocs.retention.default_profile', 'standard');
        $defaultDays = max(1, (int) ($profiles[$defaultProfile] ?? 365));
        $now = CarbonImmutable::now();

        $totalProcessed = 0;
        $totalSoftDeleted = 0;

        Organization::query()
            ->select(['id', 'retention_profile'])
            ->orderBy('id')
            ->chunkById(100, function ($organizations) use (
                $profiles,
                $defaultDays,
                $now,
                &$totalProcessed,
                &$totalSoftDeleted
            ): void {
                foreach ($organizations as $organization) {
                    $profile = (string) ($organization->retention_profile ?: '');
                    $days = max(1, (int) ($profiles[$profile] ?? $defaultDays));
                    $cutoff = $now->subDays($days);

                    DocumentRequest::query()
                        ->withoutGlobalScope('organization')
                        ->where('organization_id', (int) $organization->id)
                        ->whereNull('deleted_at')
                        ->whereIn('state', [
                            Completed::class,
                            Rejected::class,
                            Expired::class,
                            Archived::class,
                            'completed',
                            'rejected',
                            'expired',
                            'archived',
                        ])
                        ->where(function ($query) use ($cutoff): void {
                            $query
                                ->where('completed_at', '<=', $cutoff)
                                ->orWhere('expired_at', '<=', $cutoff)
                                ->orWhere('updated_at', '<=', $cutoff);
                        })
                        ->orderBy('id')
                        ->chunkById(100, function ($requests) use (
                            $profile,
                            $days,
                            $cutoff,
                            &$totalProcessed,
                            &$totalSoftDeleted
                        ): void {
                            foreach ($requests as $request) {
                                $totalProcessed++;

                                $beforeState = [
                                    'request_uuid' => $request->uuid,
                                    'state' => (string) $request->state,
                                    'completed_at' => optional($request->completed_at)->toIso8601String(),
                                    'expired_at' => optional($request->expired_at)->toIso8601String(),
                                ];

                                $request->delete();
                                $totalSoftDeleted++;

                                $this->auditLogger->log(
                                    AuditAction::RequestRetentionApplied,
                                    actor: null,
                                    actorType: ActorType::System,
                                    entityType: DocumentRequest::class,
                                    entityId: $request->id,
                                    beforeState: $beforeState,
                                    afterState: [
                                        'deleted_at' => optional($request->fresh()?->deleted_at)->toIso8601String(),
                                    ],
                                    metadata: [
                                        'retention_profile' => $profile !== '' ? $profile : 'default',
                                        'retention_days' => $days,
                                        'cutoff' => $cutoff->toIso8601String(),
                                        'reason' => 'terminal_request_retention_window_elapsed',
                                    ],
                                    organizationId: (int) $request->organization_id,
                                );
                            }
                        });
                }
            });

        Log::info('requests.retention.applied', [
            'processed' => $totalProcessed,
            'soft_deleted' => $totalSoftDeleted,
        ]);

        $this->info("Retention complete. Processed: {$totalProcessed}, soft-deleted: {$totalSoftDeleted}.");

        return self::SUCCESS;
    }
}
