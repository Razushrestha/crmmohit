<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class ComplianceAlertNote extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'uuid',
        'compliance_alert_id',
        'author_platform_user_id',
        'body',
    ];

    protected static function booted(): void
    {
        static::creating(function (ComplianceAlertNote $note): void {
            if (empty($note->uuid)) {
                $note->uuid = (string) Str::uuid();
            }
        });
    }

    public function alert(): BelongsTo
    {
        return $this->belongsTo(ComplianceAlert::class, 'compliance_alert_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_platform_user_id');
    }
}
