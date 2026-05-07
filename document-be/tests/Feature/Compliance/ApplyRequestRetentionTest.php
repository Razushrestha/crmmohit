<?php

namespace Tests\Feature\Compliance;

use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\InProgress;
use App\Models\DocumentRequest;
use App\Models\Organization;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ApplyRequestRetentionTest extends TestCase
{
    use RefreshDatabase;

    public function test_retention_command_soft_deletes_old_terminal_requests_only(): void
    {
        $org = Organization::factory()->create([
            'retention_profile' => 'short',
        ]);

        $oldTerminal = DocumentRequest::factory()->for($org)->create([
            'state' => Completed::class,
            'completed_at' => now()->subDays(45),
            'updated_at' => now()->subDays(45),
        ]);

        $activeWorkflow = DocumentRequest::factory()->for($org)->create([
            'state' => InProgress::class,
            'updated_at' => now()->subDays(45),
        ]);

        $this->artisan('requests:apply-retention')
            ->expectsOutputToContain('Retention complete.')
            ->assertSuccessful();

        $this->assertSoftDeleted('requests', ['id' => $oldTerminal->id]);
        $this->assertDatabaseHas('requests', [
            'id' => $activeWorkflow->id,
            'deleted_at' => null,
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'organization_id' => $org->id,
            'action' => 'request.retention_applied',
            'entity_id' => (string) $oldTerminal->id,
        ]);
    }
}
