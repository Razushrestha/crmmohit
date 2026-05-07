<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class DocumentFile extends Model
{
    use HasFactory;
    use SoftDeletes;

    public const VIRUS_SCAN_PENDING = 'pending';

    public const VIRUS_SCAN_CLEAN = 'clean';

    public const VIRUS_SCAN_INFECTED = 'infected';

    public const VIRUS_SCAN_ERROR = 'error';

    protected $fillable = [
        'document_id',
        'uploaded_by_id',
        'version',
        'is_active',
        'filename',
        'storage_path',
        'storage_disk',
        'mime_type',
        'size_bytes',
        'sha256',
        'virus_scan_status',
        'virus_scan_result',
        'scanned_at',
        'uploaded_at',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'version' => 'integer',
            'size_bytes' => 'integer',
            'virus_scan_result' => 'array',
            'scanned_at' => 'datetime',
            'uploaded_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (DocumentFile $file): void {
            if (empty($file->uuid)) {
                $file->uuid = (string) Str::uuid();
            }
        });
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by_id');
    }

    public function metadataExtractions(): HasMany
    {
        return $this->hasMany(DocumentMetadataExtraction::class);
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
