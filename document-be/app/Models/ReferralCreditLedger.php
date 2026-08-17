<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReferralCreditLedger extends Model
{
    protected $table = 'referral_credit_ledger';

    protected $fillable = [
        'referrer_user_id',
        'source',
        'idempotency_key',
        'base_amount_cents',
        'credit_amount_cents',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
        ];
    }

    public function referrer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'referrer_user_id');
    }
}
