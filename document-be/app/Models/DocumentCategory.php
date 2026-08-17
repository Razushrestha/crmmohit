<?php

namespace App\Models;

use App\Support\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class DocumentCategory extends Model
{
    use BelongsToOrganization;
    use HasFactory;

    protected $fillable = [
        'organization_id',
        'business_type',
        'name',
        'position',
        'status',
        'published_to_all_businesses',
        'visible_to_tenants',
        'created_by_id',
        'updated_by_id',
    ];

    protected function casts(): array
    {
        return [
            'published_to_all_businesses' => 'boolean',
            'visible_to_tenants' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (DocumentCategory $category): void {
            if (empty($category->uuid)) {
                $category->uuid = (string) Str::uuid();
            }
        });
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by_id');
    }
}
