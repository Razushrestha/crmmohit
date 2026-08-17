<?php

namespace App\Models;

use App\Support\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class DocumentLibraryItem extends Model
{
    use BelongsToOrganization;
    use HasFactory;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_ARCHIVED = 'archived';

    /** Soft-delete: row retained for FK integrity; hidden from pickers and management lists. */
    public const STATUS_DELETED = 'deleted';

    protected $fillable = [
        'organization_id',
        'business_type',
        'name',
        'category',
        'default_description',
        'applies_to_primary',
        'applies_to_secondary',
        'accepted_formats',
        'max_size_mb',
        'tags',
        'status',
        'published_to_all_businesses',
        'position',
        'created_by_id',
        'updated_by_id',
    ];

    protected function casts(): array
    {
        return [
            'applies_to_primary' => 'boolean',
            'applies_to_secondary' => 'boolean',
            'published_to_all_businesses' => 'boolean',
            'accepted_formats' => 'array',
            'tags' => 'array',
            'max_size_mb' => 'integer',
            'position' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (DocumentLibraryItem $item): void {
            if (empty($item->uuid)) {
                $item->uuid = (string) Str::uuid();
            }
        });
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by_id');
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
