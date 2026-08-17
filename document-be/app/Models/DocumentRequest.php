<?php

namespace App\Models;

use App\Domain\Requests\States\Archived;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\Expired;
use App\Domain\Requests\States\Rejected;
use App\Domain\Requests\States\RequestState;
use App\Support\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Spatie\ModelStates\HasStates;

/**
 * A document Request — a unit of work sent to an applicant asking them to
 * upload a list of documents.
 *
 * We avoid the `Request` class name because it collides with
 * {@see Request} and causes very confusing IDE + test output.
 * The DB table remains `requests`.
 */
class DocumentRequest extends Model
{
    use BelongsToOrganization;
    use HasFactory;
    use HasStates;
    use SoftDeletes;

    protected $table = 'requests';

    protected $fillable = [
        'organization_id',
        'template_id',
        'template_name',
        'assigned_broker_id',
        'created_by_id',
        'primary_applicant_name',
        'primary_applicant_email',
        'primary_applicant_phone',
        'has_secondary_applicant',
        'secondary_applicant_name',
        'secondary_applicant_email',
        'secondary_applicant_phone',
        'loan_scenario',
        'notes',
        'state',
        'due_at',
        'allow_portal_upload_after_due_at',
        'sent_at',
        'viewed_at',
        'portal_messages_read_at',
        'completed_at',
        'expired_at',
        'reminders_sent',
        'reminder_schedule_override',
        'reminder_channels_override',
        'escalation_after_days_override',
        'escalation_recipient_override',
        'portal_identity_verified_at',
        'portal_verified_channel',
        'portal_verified_identifier',
        'portal_terms_accepted_at',
        'portal_privacy_accepted_at',
        'portal_consent_ip',
        'portal_consent_user_agent',
        'deleted_by_id',
    ];

    protected function casts(): array
    {
        return [
            'has_secondary_applicant' => 'boolean',
            'due_at' => 'datetime',
            'allow_portal_upload_after_due_at' => 'boolean',
            'sent_at' => 'datetime',
            'viewed_at' => 'datetime',
            'portal_messages_read_at' => 'datetime',
            'completed_at' => 'datetime',
            'expired_at' => 'datetime',
            'state' => RequestState::class,
            'reminders_sent' => 'array',
            'reminder_schedule_override' => 'array',
            'reminder_channels_override' => 'array',
            'escalation_after_days_override' => 'integer',
            'portal_identity_verified_at' => 'datetime',
            'portal_terms_accepted_at' => 'datetime',
            'portal_privacy_accepted_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (DocumentRequest $request): void {
            if (empty($request->uuid)) {
                $request->uuid = (string) Str::uuid();
            }
        });
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }

    public function assignedBroker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_broker_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    public function deletedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'deleted_by_id');
    }

    public function documents(): HasMany
    {
        // Explicit FK because the table is `requests` (not `document_requests`),
        // so Eloquent's inferred `document_request_id` would miss.
        return $this->hasMany(Document::class, 'request_id')->orderBy('position');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class, 'request_id')->orderBy('created_at');
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    /** Whether the applicant completed OTP + legal consent for this portal link. */
    public function portalUnlocked(): bool
    {
        return $this->portal_identity_verified_at !== null
            && $this->portal_terms_accepted_at !== null
            && $this->portal_privacy_accepted_at !== null;
    }

    public function portalNextStep(): string
    {
        if ($this->portal_identity_verified_at === null) {
            return 'otp';
        }
        if ($this->portal_terms_accepted_at === null || $this->portal_privacy_accepted_at === null) {
            return 'consent';
        }

        return 'complete';
    }

    /**
     * A request is “overdue” (at-risk) when the due date is in the past and the
     * workflow has not finished in a terminal end-state.
     */
    public function isOverdue(): bool
    {
        if ($this->due_at === null) {
            return false;
        }

        if (! $this->due_at->isPast()) {
            return false;
        }

        $state = $this->state;

        return ! ($state instanceof Completed
            || $state instanceof Archived
            || $state instanceof Rejected
            || $state instanceof Expired);
    }
}
