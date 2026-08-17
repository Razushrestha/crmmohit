<?php

namespace App\Models;

use App\Support\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Template extends Model
{
    use BelongsToOrganization;
    use HasFactory;
    use SoftDeletes;

    protected $fillable = [
        'organization_id',
        'business_type',
        'name',
        'slug',
        'description',
        'default_due_days',
        'reminder_schedule',
        'reminder_channels',
        'created_by_id',
        'archived_at',
        'published_at',
        'deleted_by_id',
    ];

    protected function casts(): array
    {
        return [
            'reminder_schedule' => 'array',
            'reminder_channels' => 'array',
            'archived_at' => 'datetime',
            'published_at' => 'datetime',
            'default_due_days' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Template $template): void {
            if (empty($template->uuid)) {
                $template->uuid = (string) Str::uuid();
            }

            if (empty($template->slug) && ! empty($template->name)) {
                $template->slug = Str::slug($template->name).'-'.Str::lower(Str::random(6));
            }
        });
    }

    public function documents(): HasMany
    {
        return $this->hasMany(TemplateDocument::class)->orderBy('position');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    public function deletedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'deleted_by_id');
    }

    public function requests(): HasMany
    {
        return $this->hasMany(DocumentRequest::class);
    }

    public function isArchived(): bool
    {
        return $this->archived_at !== null;
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
