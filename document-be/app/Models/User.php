<?php

namespace App\Models;

use App\Domain\Enums\OtpChannel;
use App\Domain\Enums\UserAccountStatus;
use App\Domain\Enums\UserType;
use App\Support\Concerns\BelongsToOrganization;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use BelongsToOrganization;

    use HasApiTokens;
    use HasFactory;
    use HasRoles;
    use Notifiable;
    use SoftDeletes;

    protected $fillable = [
        'organization_id',
        'is_platform',
        'name',
        'email',
        'phone',
        'contact_email',
        'notify_copy_to_contact',
        'password',
        'user_type',
        'preferred_otp_channel',
        'referral_code',
        'referral_credit_balance_cents',
        'account_status',
        'invitation_token_hash',
        'invitation_expires_at',
    ];

    protected string $guard_name = 'sanctum';

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'notify_copy_to_contact' => 'boolean',
            'is_platform' => 'boolean',
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'user_type' => UserType::class,
            'preferred_otp_channel' => OtpChannel::class,
            'account_status' => UserAccountStatus::class,
            'invitation_expires_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (User $user): void {
            if (empty($user->uuid)) {
                $user->uuid = (string) Str::uuid();
            }
        });
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function referralCreditLedger(): HasMany
    {
        return $this->hasMany(ReferralCreditLedger::class, 'referrer_user_id');
    }

    public function isInternal(): bool
    {
        return $this->user_type === UserType::Internal;
    }

    public function isExternal(): bool
    {
        return $this->user_type === UserType::External;
    }

    /**
     * Can use {@see \App\Http\Middleware\SetRequestAccessContext} platform routes
     * and (with permission) `X-Acting-Organization-Uuid` to scope as a tenant.
     */
    public function isPlatformOperator(): bool
    {
        return (bool) $this->is_platform;
    }

    /**
     * Seeded or configured “super” platform account: full app permission
     * strings in Gate checks; does not skip policy class abilities (e.g. `view` on a model).
     */
    public function isPlatformSuperAdmin(): bool
    {
        if (! $this->isPlatformOperator()) {
            return false;
        }
        $emails = config('smartdocs.platform.super_admin_emails', []);
        if (! is_array($emails) || $emails === []) {
            return false;
        }
        $normalized = strtolower((string) $this->email);

        foreach ($emails as $e) {
            if (strtolower((string) $e) === $normalized) {
                return true;
            }
        }

        return false;
    }

    /**
     * Optional BCC for product email (FROM remains {@see config('mail.from')}, e.g. noreply).
     */
    public function bccContactEmailForNotifications(): ?string
    {
        if (! $this->notify_copy_to_contact) {
            return null;
        }
        $contact = $this->contact_email;
        if ($contact === null || trim($contact) === '') {
            return null;
        }
        if (strtolower(trim($contact)) === strtolower((string) $this->email)) {
            return null;
        }

        return trim($contact);
    }
}
