<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class ComplianceRetentionPolicy extends Model
{
    use SoftDeletes;

    public const ACTION_NOTIFY = 'notify';

    public const ACTION_ARCHIVE = 'archive';

    public const ACTION_DELETE = 'delete';

    /** @var list<string> */
    public const ACTIONS = [
        self::ACTION_NOTIFY,
        self::ACTION_ARCHIVE,
        self::ACTION_DELETE,
    ];

    protected $fillable = [
        'uuid',
        'organization_id',
        'name',
        'region',
        'business_type_key',
        'doc_category',
        'action',
        'retention_days',
        'legal_hold',
        'is_active',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'legal_hold' => 'boolean',
            'is_active' => 'boolean',
            'metadata' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (ComplianceRetentionPolicy $policy): void {
            if (empty($policy->uuid)) {
                $policy->uuid = (string) Str::uuid();
            }
        });
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function jobs(): HasMany
    {
        return $this->hasMany(ComplianceRetentionJob::class)->orderByDesc('id');
    }
}
