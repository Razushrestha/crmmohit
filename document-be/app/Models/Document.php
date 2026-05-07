<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class Document extends Model
{
    use HasFactory;

    public const STATUS_REQUESTED = 'requested';

    public const STATUS_SUBMITTED = 'submitted';

    public const STATUS_APPROVED = 'approved';

    public const STATUS_REJECTED = 'rejected';

    public const STATUS_NOT_APPLICABLE = 'not_applicable';

    public const STATUSES = [
        self::STATUS_REQUESTED,
        self::STATUS_SUBMITTED,
        self::STATUS_APPROVED,
        self::STATUS_REJECTED,
        self::STATUS_NOT_APPLICABLE,
    ];

    protected $fillable = [
        'request_id',
        'document_library_item_id',
        'name',
        'category',
        'description',
        'is_required',
        'applies_to_primary',
        'applies_to_secondary',
        'accepted_formats',
        'max_size_mb',
        'position',
        'status',
        'reject_reason',
        'approved_at',
        'rejected_at',
    ];

    protected function casts(): array
    {
        return [
            'is_required' => 'boolean',
            'applies_to_primary' => 'boolean',
            'applies_to_secondary' => 'boolean',
            'accepted_formats' => 'array',
            'max_size_mb' => 'integer',
            'position' => 'integer',
            'approved_at' => 'datetime',
            'rejected_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Document $doc): void {
            if (empty($doc->uuid)) {
                $doc->uuid = (string) Str::uuid();
            }
        });
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(DocumentRequest::class, 'request_id');
    }

    public function libraryItem(): BelongsTo
    {
        return $this->belongsTo(DocumentLibraryItem::class, 'document_library_item_id');
    }

    public function files(): HasMany
    {
        return $this->hasMany(DocumentFile::class)->orderByDesc('version');
    }

    public function activeFile(): HasOne
    {
        return $this->hasOne(DocumentFile::class)->where('is_active', true);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class)->orderBy('created_at');
    }

    public function metadataExtractions(): HasMany
    {
        return $this->hasMany(DocumentMetadataExtraction::class)->orderByDesc('created_at');
    }

    public function latestMetadataExtraction(): HasOne
    {
        return $this->hasOne(DocumentMetadataExtraction::class)->latestOfMany();
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
