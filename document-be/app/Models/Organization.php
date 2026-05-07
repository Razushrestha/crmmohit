<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Organization extends Model
{
    use HasFactory;
    use SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'timezone',
        'retention_profile',
        'business_type',
        'business_category_uuid',
        'team_member_limit',
        'subscription_status',
        'subscription_plan',
        'plan_monthly_price_cents',
        'billing_cycle',
        'trial_ends_at',
        'subscribed_at',
        'subscription_canceled_at',
        'suspended_at',
        'health_score',
        'settings',
        'referred_by_user_id',
        'referral_reward_window_ends_at',
        'billing_email',
    ];

    protected $hidden = [];

    /**
     * Organizations on this business type with a subscription that should block registry deletes.
     */
    public static function countBlockingSubscriptionsForBusinessType(string $businessTypeKey): int
    {
        $now = now();

        return static::query()
            ->where('business_type', $businessTypeKey)
            ->where(function (Builder $q) use ($now): void {
                $q->whereIn('subscription_status', ['active', 'past_due'])
                    ->orWhere(function (Builder $nested) use ($now): void {
                        $nested->where('subscription_status', 'trialing')
                            ->where(function (Builder $t) use ($now): void {
                                $t->whereNull('trial_ends_at')->orWhere('trial_ends_at', '>=', $now);
                            });
                    });
            })
            ->count();
    }

    protected function casts(): array
    {
        return [
            'settings' => 'array',
            'team_member_limit' => 'integer',
            'plan_monthly_price_cents' => 'integer',
            'health_score' => 'integer',
            'trial_ends_at' => 'datetime',
            'subscribed_at' => 'datetime',
            'subscription_canceled_at' => 'datetime',
            'suspended_at' => 'datetime',
            'referral_reward_window_ends_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Organization $organization): void {
            if (empty($organization->uuid)) {
                $organization->uuid = (string) Str::uuid();
            }

            if (empty($organization->slug) && ! empty($organization->name)) {
                $organization->slug = Str::slug($organization->name);
            }
        });
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function referredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'referred_by_user_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class);
    }
}
