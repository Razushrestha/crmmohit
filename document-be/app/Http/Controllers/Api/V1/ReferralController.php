<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\ApiResponse;
use App\Models\ReferralCreditLedger;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Referral program: ledger for earned credits (populated by billing when integrated).
 */
final class ReferralController
{
    use ApiResponse;

    public function ledger(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        if (! $user->isInternal() || $user->is_platform) {
            return $this->failure('forbidden', 'Referral program is for organisation accounts.', 403);
        }

        $rows = ReferralCreditLedger::query()
            ->where('referrer_user_id', $user->id)
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        return $this->success(
            data: [
                'items' => $rows->map(fn (ReferralCreditLedger $row) => [
                    'id' => (string) $row->id,
                    'source' => $row->source,
                    'base_amount_cents' => (int) $row->base_amount_cents,
                    'credit_amount_cents' => (int) $row->credit_amount_cents,
                    'created_at' => $row->created_at?->toIso8601String(),
                ])->values()->all(),
            ],
        );
    }
}
