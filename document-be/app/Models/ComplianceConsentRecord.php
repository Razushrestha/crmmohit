<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class ComplianceConsentRecord extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'uuid',
        'organization_id',
        'source_audit_log_id',
        'consent_type',
        'legal_version',
        'method',
        'request_uuid',
        'subject_hint',
        'ip_address',
        'user_agent',
        'evidence_sha256',
        'metadata',
        'revoked_at',
        'revoke_reason',
        'revoked_by_platform_user_id',
    ];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'revoked_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (ComplianceConsentRecord $record): void {
            if (empty($record->uuid)) {
                $record->uuid = (string) Str::uuid();
            }
        });
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function sourceAuditLog(): BelongsTo
    {
        return $this->belongsTo(AuditLog::class, 'source_audit_log_id');
    }

    public function revokedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'revoked_by_platform_user_id');
    }
}
