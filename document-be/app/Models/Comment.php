<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Comment extends Model
{
    use HasFactory;
    use SoftDeletes;

    public const KIND_COMMENT = 'comment';

    public const KIND_SYSTEM = 'system';

    public const KIND_APPROVAL = 'approval';

    public const KIND_REJECTION = 'rejection';

    public const KIND_UPLOAD = 'upload';

    /** Applicant message from the secure portal (no logged-in user). */
    public const KIND_PORTAL = 'portal';

    public const KINDS = [
        self::KIND_COMMENT,
        self::KIND_SYSTEM,
        self::KIND_APPROVAL,
        self::KIND_REJECTION,
        self::KIND_UPLOAD,
        self::KIND_PORTAL,
    ];

    protected $fillable = [
        'request_id',
        'document_id',
        'user_id',
        'kind',
        'body',
        'meta',
    ];

    protected function casts(): array
    {
        return [
            'meta' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Comment $comment): void {
            if (empty($comment->uuid)) {
                $comment->uuid = (string) Str::uuid();
            }
        });
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(DocumentRequest::class, 'request_id');
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
