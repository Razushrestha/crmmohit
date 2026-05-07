<?php

namespace Tests\Feature\Requests;

use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\Draft;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BulkTransitionTest extends TestCase
{
    use RefreshDatabase;

    public function test_bulk_can_archive_two_requests(): void
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        $a = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id, 'state' => Draft::class])
            ->create();
        $b = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id, 'state' => Draft::class])
            ->create();

        Sanctum::actingAs($broker);

        $res = $this->postJson('/api/v1/requests/bulk-transition', [
            'uuids' => [$a->uuid, $b->uuid],
            'target' => 'archived',
        ]);

        $res->assertOk();
        $res->assertJsonPath('data.succeeded.0', $a->uuid);
        $res->assertJsonPath('data.succeeded.1', $b->uuid);
        $this->assertSame('archived', (string) $a->fresh()->state);
        $this->assertSame('archived', (string) $b->fresh()->state);
    }
}
