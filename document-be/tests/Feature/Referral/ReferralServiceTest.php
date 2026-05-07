<?php

namespace Tests\Feature\Referral;

use App\Models\Organization;
use App\Models\User;
use App\Services\Referral\ReferralService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReferralServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_record_eligible_purchase_credits_referrer_25_percent(): void
    {
        $referrer = User::factory()->create([
            'referral_code' => 'ABCDE12345',
            'referral_credit_balance_cents' => 0,
        ]);
        $org = Organization::factory()->create(['referred_by_user_id' => $referrer->id]);

        $service = app(ReferralService::class);
        $row = $service->recordEligiblePurchase(
            $org,
            10_000,
            'stripe:inv_1',
            ['invoice_id' => 'inv_1'],
        );
        $this->assertNotNull($row);
        $this->assertSame(2_500, (int) $row->credit_amount_cents);
        $referrer->refresh();
        $this->assertSame(2_500, (int) $referrer->referral_credit_balance_cents);
    }

    public function test_idempotency_skips_second_call(): void
    {
        $referrer = User::factory()->create(['referral_code' => 'FGHIJ67890']);
        $org = Organization::factory()->create(['referred_by_user_id' => $referrer->id]);

        $service = app(ReferralService::class);
        $a = $service->recordEligiblePurchase($org, 1_00, 'pay:1');
        $b = $service->recordEligiblePurchase($org, 1_00, 'pay:1');
        $this->assertNotNull($a);
        $this->assertNull($b);
        $referrer->refresh();
        $this->assertSame(25, (int) $referrer->referral_credit_balance_cents);
    }
}
