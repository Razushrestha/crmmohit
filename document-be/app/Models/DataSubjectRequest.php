<?php

namespace App\Models;

use App\Support\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class DataSubjectRequest extends Model
{
    use BelongsToOrganization;
    use HasFactory;

    public const TYPE_ACCESS_EXPORT = 'access_export';

    public const TYPE_ERASURE = 'erasure';

    public const STATUS_OPEN = 'open';

    public const STATUS_IN_PROGRESS = 'in_progress';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_REJECTED = 'rejected';

    protected $fillable = [
        'organization_id',
        'requested_by_user_id',
        'subject_type',
        'subject_name',
        'subject_email',
        'request_type',
        'status',
        'legal_region',
        'request_notes',
        'resolution_notes',
        'result_payload',
        'due_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'result_payload' => 'array',
            'due_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (DataSubjectRequest $request): void {
            if (empty($request->uuid)) {
                $request->uuid = (string) Str::uuid();
            }
        });
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by_user_id');
    }
}
