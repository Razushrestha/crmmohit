<?php

namespace Tests\Feature\Requests;

use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\Sent;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RequestDueDatePatchTest extends TestCase
{
    use RefreshDatabase;

    public function test_broker_can_patch_due_at_while_request_is_draft(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'due_at' => now()->addDays(7),
        ]);

        Sanctum::actingAs($broker);

        $next = CarbonImmutable::parse('2030-06-15T14:30:00Z');

        $response = $this->patchJson("/api/v1/requests/{$request->uuid}", [
            'due_at' => $next->toIso8601String(),
        ]);

        $response->assertOk()
            ->assertJsonPath('data.due_at', $next->toIso8601String());

        $this->assertTrue($request->fresh()->due_at->equalTo($next));
        $this->assertDatabaseHas('audit_logs', ['action' => 'request.updated']);
    }

    public function test_broker_cannot_patch_due_at_after_request_is_sent(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Sent::class,
            'due_at' => now()->addDays(7),
        ]);

        Sanctum::actingAs($broker);

        $this->patchJson("/api/v1/requests/{$request->uuid}", [
            'due_at' => now()->addDays(20)->toIso8601String(),
        ])->assertStatus(403);
    }

    public function test_admin_can_patch_due_at_after_request_is_sent(): void
    {
        [$org, $broker] = $this->brokerIn();
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Sent::class,
            'due_at' => now()->addDays(7),
        ]);

        Sanctum::actingAs($admin);

        $next = CarbonImmutable::parse('2031-01-10T09:00:00Z');

        $this->patchJson("/api/v1/requests/{$request->uuid}", [
            'due_at' => $next->toIso8601String(),
        ])
            ->assertOk()
            ->assertJsonPath('data.due_at', $next->toIso8601String());
    }

    public function test_admin_can_clear_due_at_with_null(): void
    {
        [$org, $broker] = $this->brokerIn();
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Sent::class,
            'due_at' => now()->addDays(7),
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/requests/{$request->uuid}", [
            'due_at' => null,
        ])
            ->assertOk()
            ->assertJsonPath('data.due_at', null);

        $this->assertNull($request->fresh()->due_at);
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    private function brokerIn(): array
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        return [$org, $broker];
    }
}
