<?php

namespace App\Services\Referral;

use App\Domain\Enums\UserType;
use App\Models\Organization;
use App\Models\ReferralCreditLedger;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class ReferralService
{
    public const REWARD_RATE_PERCENT = 25;

    private static ?bool $usersHasReferralColumns = null;

    /**
     * True when referral migrations have been applied (`users.referral_code`, etc.).
     */
    public function referralSchemaIsReady(): bool
    {
        if (self::$usersHasReferralColumns !== null) {
            return self::$usersHasReferralColumns;
        }

        return self::$usersHasReferralColumns = Schema::hasColumn('users', 'referral_code');
    }

    /**
     * Ensure internal staff have a public referral code (used in share links).
     *
     * @return bool True when a new code was written (caller may refresh the model).
     */
    public function ensureReferralCode(User $user): bool
    {
        if (! $this->referralSchemaIsReady()) {
            return false;
        }
        if ($user->is_platform || $user->user_type !== UserType::Internal) {
            return false;
        }
        if ($user->referral_code !== null && $user->referral_code !== '') {
            return false;
        }
        $user->forceFill(['referral_code' => $this->generateUniqueCode()])->save();

        return true;
    }

    public function publicShareUrl(User $user): string
    {
        if (! $this->referralSchemaIsReady()) {
            return '';
        }
        $this->ensureReferralCode($user);
        $base = rtrim((string) config('smartdocs.referral.frontend_base_url'), '/');
        $path = ltrim((string) config('smartdocs.referral.landing_path', '/join'), '/');
        $code = (string) $user->referral_code;

        return $path === '' ? $base.'?ref='.$code : $base.'/'.$path.'?ref='.$code;
    }

    public function programSummary(): string
    {
        return sprintf(
            'You earn %d%% of eligible purchases (excl. taxes) from anyone who joins with your link, '.
            'credited to your account for the referee\'s first 12 months as a paying customer. '.
            'Subject to the referral program terms.',
            self::REWARD_RATE_PERCENT
        );
    }

    /**
     * Apply 25% credit to the referring user when a referred organisation pays
     * (e.g. from a Stripe `invoice.paid` webhook). Idempotent per {@see $idempotencyKey}.
     * Only applies within 12 months of the first qualifying purchase on that organisation.
     *
     * @param  array<string, mixed>  $metadata
     * @return ReferralCreditLedger|null  Null when no credit is applied
     */
    public function recordEligiblePurchase(
        Organization $organization,
        int $baseAmountCents,
        string $idempotencyKey,
        array $metadata = [],
    ): ?ReferralCreditLedger {
        if (! $this->referralSchemaIsReady() || ! Schema::hasTable('referral_credit_ledger')) {
            return null;
        }
        if ($baseAmountCents < 1 || $idempotencyKey === '') {
            return null;
        }

        return DB::transaction(function () use ($organization, $baseAmountCents, $idempotencyKey, $metadata): ?ReferralCreditLedger {
            if (ReferralCreditLedger::query()
                ->where('idempotency_key', $idempotencyKey)
                ->lockForUpdate()
                ->exists()) {
                return null;
            }

            /** @var Organization|null $org */
            $org = Organization::query()
                ->lockForUpdate()
                ->find($organization->id);
            if ($org === null || $org->referred_by_user_id === null) {
                return null;
            }

            if ($org->referral_reward_window_ends_at === null) {
                $org->forceFill(['referral_reward_window_ends_at' => now()->addYear()])->save();
            } elseif (now()->isAfter($org->referral_reward_window_ends_at)) {
                return null;
            }

            $referrer = User::query()
                ->lockForUpdate()
                ->find($org->referred_by_user_id);
            if ($referrer === null) {
                return null;
            }

            $credit = (int) round($baseAmountCents * (self::REWARD_RATE_PERCENT / 100.0));
            if ($credit < 1) {
                return null;
            }

            $row = ReferralCreditLedger::query()->create([
                'referrer_user_id' => $referrer->id,
                'source' => 'purchase',
                'idempotency_key' => $idempotencyKey,
                'base_amount_cents' => $baseAmountCents,
                'credit_amount_cents' => $credit,
                'metadata' => array_merge($metadata, [
                    'organization_id' => $org->id,
                    'organization_uuid' => $org->uuid,
                ]),
            ]);

            $referrer->increment('referral_credit_balance_cents', $credit);

            return $row;
        });
    }

    private function generateUniqueCode(): string
    {
        for ($i = 0; $i < 12; $i++) {
            $code = strtoupper(Str::random(10));
            if (! User::query()->where('referral_code', $code)->exists()) {
                return $code;
            }
        }

        return strtoupper(Str::uuid()->toString());
    }
}
