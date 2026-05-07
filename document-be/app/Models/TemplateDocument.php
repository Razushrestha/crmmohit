<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class TemplateDocument extends Model
{
    use HasFactory;

    protected $fillable = [
        'template_id',
        'document_library_item_id',
        'name',
        'category',
        'description',
        'is_required',
        'applies_to_primary',
        'applies_to_secondary',
        'accepted_formats',
        'max_size_mb',
        'visibility_rules',
        'position',
    ];

    protected function casts(): array
    {
        return [
            'is_required' => 'boolean',
            'applies_to_primary' => 'boolean',
            'applies_to_secondary' => 'boolean',
            'accepted_formats' => 'array',
            'visibility_rules' => 'array',
            'max_size_mb' => 'integer',
            'position' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (TemplateDocument $doc): void {
            if (empty($doc->uuid)) {
                $doc->uuid = (string) Str::uuid();
            }
        });
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }

    public function libraryItem(): BelongsTo
    {
        return $this->belongsTo(DocumentLibraryItem::class, 'document_library_item_id');
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
