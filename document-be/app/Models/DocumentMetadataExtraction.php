<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class DocumentMetadataExtraction extends Model
{
    protected $fillable = [
        'organization_id',
        'document_id',
        'document_file_id',
        'status',
        'document_type',
        'ocr_provider',
        'ai_provider',
        'ocr_text',
        'extracted_data',
        'confidence_scores',
        'overall_confidence',
        'override_data',
        'override_reason',
        'overridden_by_id',
        'overridden_at',
        'processed_at',
        'error_message',
    ];

    protected function casts(): array
    {
        return [
            'extracted_data' => 'array',
            'confidence_scores' => 'array',
            'override_data' => 'array',
            'overall_confidence' => 'decimal:2',
            'overridden_at' => 'datetime',
            'processed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $model): void {
            if (empty($model->uuid)) {
                $model->uuid = (string) Str::uuid();
            }
        });
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function documentFile(): BelongsTo
    {
        return $this->belongsTo(DocumentFile::class);
    }

    public function overriddenBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'overridden_by_id');
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function resolvedData(): array
    {
        $base = is_array($this->extracted_data) ? $this->extracted_data : [];
        $override = is_array($this->override_data) ? $this->override_data : [];

        return array_merge($base, $override);
    }
}
