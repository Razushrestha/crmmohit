<?php

namespace App\Models;

use App\Support\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class SupportTicketMessage extends Model
{
    use BelongsToOrganization;
    use HasFactory;

    protected $fillable = [
        'support_ticket_id',
        'organization_id',
        'author_id',
        'body',
        'attachments',
    ];

    protected static function booted(): void
    {
        static::creating(function (SupportTicketMessage $message): void {
            if (empty($message->uuid)) {
                $message->uuid = (string) Str::uuid();
            }
        });
    }

    protected function casts(): array
    {
        return [
            'attachments' => 'array',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(SupportTicket::class, 'support_ticket_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id')
            ->withoutGlobalScope('organization');
    }
}
