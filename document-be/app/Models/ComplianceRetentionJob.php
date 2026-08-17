<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class ComplianceRetentionJob extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_RUNNING = 'running';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_FAILED = 'failed';

    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'uuid',
        'compliance_retention_policy_id',
        'status',
        'scheduled_at',
        'executed_at',
        'records_matched',
        'records_processed',
        'dry_run',
        'summary',
    ];

    protected function casts(): array
    {
        return [
            'scheduled_at' => 'datetime',
            'executed_at' => 'datetime',
            'dry_run' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (ComplianceRetentionJob $job): void {
            if (empty($job->uuid)) {
                $job->uuid = (string) Str::uuid();
            }
        });
    }

    public function policy(): BelongsTo
    {
        return $this->belongsTo(
            ComplianceRetentionPolicy::class,
            'compliance_retention_policy_id',
        );
    }
}
