<?php

namespace Tests\Feature\Dashboard;

use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\Draft;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RequestMetricsTest extends TestCase
{
    use RefreshDatabase;

    public function test_broker_can_fetch_request_metrics(): void
    {
        [$org, $broker] = $this->brokerIn();

        DocumentRequest::factory()->for($org)->count(2)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Draft::class,
        ]);

        Sanctum::actingAs($broker);

        $response = $this->getJson('/api/v1/requests/metrics');

        $response->assertStatus(200)
            ->assertJsonPath('data.total_requests', 2)
            ->assertJsonStructure([
                'data' => [
                    'total_requests',
                    'completed_this_month',
                    'awaiting_review',
                    'at_risk',
                    'by_state',
                    'average_progress',
                    'avg_days_to_complete',
                    'alerts',
                    'generated_at',
                ],
            ]);
    }

    public function test_metrics_reflect_awaiting_review_count(): void
    {
        [$org, $broker] = $this->brokerIn();

        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
        ]);
        $request->state = new AwaitingReview($request);
        $request->save();

        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/requests/metrics')
            ->assertStatus(200)
            ->assertJsonPath('data.awaiting_review', 1);
    }

    public function test_metrics_is_not_accessible_from_other_org(): void
    {
        $orgA = Organization::factory()->create();
        $orgB = Organization::factory()->create();

        $brokerA = User::factory()->inOrganization($orgA)->create();
        $brokerA->assignRole(UserRole::Broker->value);

        DocumentRequest::factory()->for($orgB)->create([
            'state' => Completed::class,
            'completed_at' => now(),
        ]);

        Sanctum::actingAs($brokerA);

        $this->getJson('/api/v1/requests/metrics')
            ->assertStatus(200)
            ->assertJsonPath('data.total_requests', 0);
    }

    public function test_total_requests_excludes_completed_and_other_terminal_states(): void
    {
        [$org, $broker] = $this->brokerIn();

        DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Draft::class,
        ]);
        DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Completed::class,
            'completed_at' => now(),
        ]);

        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/requests/metrics')
            ->assertStatus(200)
            ->assertJsonPath('data.total_requests', 1);
    }

    public function test_avg_days_to_complete_is_mean_of_completed_durations(): void
    {
        [$org, $broker] = $this->brokerIn();

        $start = now()->subDays(20);
        DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Completed::class,
            'created_at' => $start,
            'completed_at' => $start->copy()->addDays(10),
        ]);
        DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Completed::class,
            'created_at' => $start,
            'completed_at' => $start->copy()->addDays(4),
        ]);

        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/requests/metrics')
            ->assertStatus(200)
            ->assertJsonPath('data.avg_days_to_complete', 7);
    }

    public function test_avg_seconds_to_complete_reflects_sub_day_durations(): void
    {
        [$org, $broker] = $this->brokerIn();

        $created = now()->subMinutes(2);
        DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Completed::class,
            'created_at' => $created,
            'completed_at' => now(),
        ]);

        Sanctum::actingAs($broker);

        $response = $this->getJson('/api/v1/requests/metrics')->assertStatus(200);
        $data = $response->json('data');
        $this->assertSame(120, $data['avg_seconds_to_complete']);
        $this->assertEqualsWithDelta(120 / 86_400, (float) $data['avg_days_to_complete'], 0.000_1);
    }

    public function test_avg_seconds_to_first_upload_means_invite_to_earliest_file(): void
    {
        [$org, $broker] = $this->brokerIn();

        $sent = now()->subHours(6);

        $r1 = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'sent_at' => $sent,
            'created_at' => $sent->copy()->subDay(),
        ]);
        $doc1 = Document::factory()->for($r1, 'request')->create();
        DocumentFile::create([
            'uuid' => (string) Str::uuid(),
            'document_id' => $doc1->id,
            'version' => 1,
            'is_active' => true,
            'filename' => 'one.pdf',
            'storage_path' => 'tests/one',
            'mime_type' => 'application/pdf',
            'size_bytes' => 100,
            'virus_scan_status' => DocumentFile::VIRUS_SCAN_CLEAN,
            'uploaded_at' => $sent->copy()->addHour(),
        ]);

        $r2 = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'sent_at' => $sent,
            'created_at' => $sent->copy()->subDay(),
        ]);
        $doc2 = Document::factory()->for($r2, 'request')->create();
        DocumentFile::create([
            'uuid' => (string) Str::uuid(),
            'document_id' => $doc2->id,
            'version' => 1,
            'is_active' => true,
            'filename' => 'two.pdf',
            'storage_path' => 'tests/two',
            'mime_type' => 'application/pdf',
            'size_bytes' => 120,
            'virus_scan_status' => DocumentFile::VIRUS_SCAN_CLEAN,
            'uploaded_at' => $sent->copy()->addHours(3),
        ]);

        Sanctum::actingAs($broker);

        $this->getJson('/api/v1/requests/metrics')
            ->assertStatus(200)
            ->assertJsonPath('data.avg_seconds_to_first_upload', 7_200);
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
