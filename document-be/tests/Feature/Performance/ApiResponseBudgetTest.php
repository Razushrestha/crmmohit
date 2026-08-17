<?php

namespace Tests\Feature\Performance;

use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\Draft;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Fails the build if hot-path JSON APIs exceed 1s in the local integration
 * environment (sqlite, Mail::fake). For production, also ensure
 * <code>QUEUE_CONNECTION</code> is not <code>sync</code> for real queue workers,
 * and use <code>database</code> / <code>redis</code> for throughput.
 */
class ApiResponseBudgetTest extends TestCase
{
    use RefreshDatabase;

    private const BUDGET_MS = 1_000.0;

    public function test_public_health_is_fast(): void
    {
        $this->getJson('/api/v1/health'); // warm routes / opcache
        $ms = $this->measuredMs(fn () => $this->getJson('/api/v1/health'));
        $this->assertOkBudget($ms, 'GET /api/v1/health');
    }

    public function test_authenticated_core_endpoints_stay_within_one_second(): void
    {
        Mail::fake();

        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        $template = Template::factory()->for($org)->create();
        $template->documents()->createMany([
            ['uuid' => (string) Str::uuid(), 'name' => 'A', 'is_required' => true, 'max_size_mb' => 20, 'position' => 0],
            ['uuid' => (string) Str::uuid(), 'name' => 'B', 'is_required' => true, 'max_size_mb' => 20, 'position' => 1],
        ]);

        $request = DocumentRequest::factory()->for($org)->create([
            'template_id' => $template->id,
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Draft::class,
            'primary_applicant_email' => 'a@b.test',
        ]);
        Document::factory()->create(['request_id' => $request->id, 'name' => 'Doc1', 'is_required' => true, 'max_size_mb' => 20]);

        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/me');
        $this->getJson('/api/v1/requests');

        $cases = [
            'GET /api/v1/me' => fn () => $this->getJson('/api/v1/me'),
            'GET /api/v1/requests' => fn () => $this->getJson('/api/v1/requests'),
            'GET /api/v1/requests/metrics' => fn () => $this->getJson('/api/v1/requests/metrics'),
            'GET /api/v1/templates' => fn () => $this->getJson('/api/v1/templates'),
            "GET /api/v1/requests/{$request->uuid}" => fn () => $this->getJson("/api/v1/requests/{$request->uuid}"),
            "GET /api/v1/templates/{$template->uuid}" => fn () => $this->getJson("/api/v1/templates/{$template->uuid}"),
            "GET /api/v1/requests/{$request->uuid}/comments" => fn () => $this->getJson("/api/v1/requests/{$request->uuid}/comments"),
        ];
        foreach ($cases as $label => $call) {
            $ms = $this->measuredMs($call);
            $this->assertOkBudget($ms, $label);
        }

        $ms = $this->measuredMs(
            fn () => $this->postJson(
                "/api/v1/requests/{$request->uuid}/transition",
                ['target' => 'sent', 'confirm_send' => true],
            ),
        );
        $this->assertOkBudget($ms, 'POST /api/v1/requests/{id}/transition (draft→sent)');

        $this->getJson("/api/v1/requests/{$request->uuid}")->assertOk();
    }

    private function measuredMs(callable $call): float
    {
        $s = hrtime(true);
        $call();
        $e = hrtime(true);

        return ($e - $s) / 1_000_000.0;
    }

    private function assertOkBudget(float $ms, string $label): void
    {
        $this->assertLessThan(
            self::BUDGET_MS,
            $ms,
            sprintf('%s took %.0fms (budget %dms).', $label, $ms, (int) self::BUDGET_MS),
        );
    }
}
