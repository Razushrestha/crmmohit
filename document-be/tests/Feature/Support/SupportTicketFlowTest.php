<?php

namespace Tests\Feature\Support;

use App\Domain\Enums\UserRole;
use App\Mail\Support\SupportTicketCompletedMail;
use App\Mail\Support\SupportTicketReplyMail;
use App\Models\Organization;
use App\Models\SupportTicket;
use App\Models\User;
use App\Services\Storage\PresignedUrl;
use App\Services\Storage\PresignedUrlResult;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Mockery;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class SupportTicketFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_tenant_admin_can_report_and_list_support_tickets(): void
    {
        $tenantAdmin = $this->makeTenantAdmin();
        Sanctum::actingAs($tenantAdmin);

        $created = $this->postJson('/api/v1/support/tickets', [
            'subject' => 'Upload issue',
            'description' => 'Client upload keeps timing out at 85%',
            'is_escalated' => true,
            'priority' => SupportTicket::PRIORITY_HIGH,
        ]);

        $created->assertStatus(201)
            ->assertJsonPath('data.status', SupportTicket::STATUS_NOT_STARTED)
            ->assertJsonPath('data.priority', SupportTicket::PRIORITY_HIGH)
            ->assertJsonPath('data.is_escalated', true);

        $this->getJson('/api/v1/support/tickets')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.meta.status_counts.not_started', 1)
            ->assertJsonPath('data.items.0.subject', 'Upload issue');
    }

    public function test_platform_operator_can_view_and_update_ticket_status(): void
    {
        $tenantAdmin = $this->makeTenantAdmin();
        $ticket = SupportTicket::query()->create([
            'organization_id' => (int) $tenantAdmin->organization_id,
            'reported_by_id' => (int) $tenantAdmin->id,
            'subject' => 'Escalated request',
            'description' => 'Need urgent help on overdue request',
            'status' => SupportTicket::STATUS_NOT_STARTED,
            'priority' => SupportTicket::PRIORITY_MEDIUM,
            'is_escalated' => true,
            'meta' => ['source' => 'tenant_portal'],
        ]);

        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);
        Mail::fake();

        $this->getJson('/api/v1/platform/support/tickets?escalated=1')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.items.0.id', (string) $ticket->uuid)
            ->assertJsonPath('data.items.0.has_unread_messages', true);

        $this->patchJson("/api/v1/platform/support/tickets/{$ticket->uuid}", [
            'status' => SupportTicket::STATUS_IN_PROGRESS,
            'resolution_note' => 'Investigating the tenant setup.',
        ])->assertOk()
            ->assertJsonPath('data.status', SupportTicket::STATUS_IN_PROGRESS);

        $this->patchJson("/api/v1/platform/support/tickets/{$ticket->uuid}", [
            'status' => SupportTicket::STATUS_COMPLETED,
            'resolution_note' => 'Issue fixed and verified.',
        ])->assertOk()
            ->assertJsonPath('data.status', SupportTicket::STATUS_COMPLETED);

        Mail::assertSent(SupportTicketCompletedMail::class);
    }

    public function test_ticket_conversation_flows_between_tenant_admin_and_platform_operator(): void
    {
        $tenantAdmin = $this->makeTenantAdmin();
        $ticket = SupportTicket::query()->create([
            'organization_id' => (int) $tenantAdmin->organization_id,
            'reported_by_id' => (int) $tenantAdmin->id,
            'subject' => 'Need help with OCR mismatch',
            'description' => 'OCR captured wrong values on payslip.',
            'status' => SupportTicket::STATUS_NOT_STARTED,
            'priority' => SupportTicket::PRIORITY_MEDIUM,
            'is_escalated' => false,
        ]);

        Sanctum::actingAs($tenantAdmin);
        Mail::fake();
        $this->postJson("/api/v1/support/tickets/{$ticket->uuid}/messages", [
            'body' => 'Can you please check this urgently?',
        ])->assertStatus(201)
            ->assertJsonPath('data.author.is_platform', false);

        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);
        $this->postJson("/api/v1/platform/support/tickets/{$ticket->uuid}/messages", [
            'body' => 'Thanks, reviewing now and will update shortly.',
        ])->assertStatus(201)
            ->assertJsonPath('data.author.is_platform', true);
        Mail::assertSent(SupportTicketReplyMail::class);

        Sanctum::actingAs($tenantAdmin);
        $this->getJson("/api/v1/support/tickets/{$ticket->uuid}/messages")
            ->assertOk()
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.items.1.author.is_platform', true);
    }

    public function test_create_ticket_requires_description_or_attachment(): void
    {
        $tenantAdmin = $this->makeTenantAdmin();
        Sanctum::actingAs($tenantAdmin);

        $this->postJson('/api/v1/support/tickets', [
            'subject' => 'Empty ticket',
            'description' => '',
        ])->assertStatus(422);
    }

    public function test_tenant_can_create_ticket_with_attachment_when_object_exists(): void
    {
        Storage::fake('r2');

        $tenantAdmin = $this->makeTenantAdmin();
        $orgId = (int) $tenantAdmin->organization_id;
        $storagePath = sprintf('org-%d/support-tickets/draft/test-ulid.pdf', $orgId);
        Storage::disk('r2')->put($storagePath, '%PDF fake');

        Sanctum::actingAs($tenantAdmin);

        $this->postJson('/api/v1/support/tickets', [
            'subject' => 'Screenshot issue',
            'description' => '',
            'attachments' => [[
                'storage_path' => $storagePath,
                'filename' => 'screenshot.pdf',
                'mime_type' => 'application/pdf',
                'size_bytes' => strlen('%PDF fake'),
            ]],
        ])->assertStatus(201)
            ->assertJsonPath('data.subject', 'Screenshot issue')
            ->assertJsonCount(1, 'data.attachments');
    }

    public function test_issue_attachment_upload_url_returns_presigned_put(): void
    {
        $tenantAdmin = $this->makeTenantAdmin();
        $orgId = (int) $tenantAdmin->organization_id;

        $fakeResult = new PresignedUrlResult(
            url: 'https://r2.fake/key',
            method: 'PUT',
            headers: ['Content-Type' => 'application/pdf'],
            expiresAt: now()->addMinutes(10),
            storagePath: sprintf('org-%d/support-tickets/draft/01ABCDEFGHJKMNPQRSTVWXYZ.pdf', $orgId),
        );

        $mock = Mockery::mock(PresignedUrl::class);
        $mock->shouldReceive('buildSupportTicketUploadKey')->once()->andReturn($fakeResult->storagePath);
        $mock->shouldReceive('issueUpload')->once()->andReturn($fakeResult);
        $this->app->instance(PresignedUrl::class, $mock);

        Sanctum::actingAs($tenantAdmin);

        $this->postJson('/api/v1/support/tickets/attachments/upload-url', [
            'filename' => 'report.pdf',
            'content_type' => 'application/pdf',
            'size_bytes' => 1024,
        ])->assertStatus(201)
            ->assertJsonPath('data.storage_path', $fakeResult->storagePath)
            ->assertJsonPath('data.method', 'PUT');
    }

    public function test_tenant_can_upload_support_attachment_via_multipart(): void
    {
        Storage::fake('r2');

        $tenantAdmin = $this->makeTenantAdmin();
        Sanctum::actingAs($tenantAdmin);

        $file = UploadedFile::fake()->create('report.pdf', 50);

        $response = $this->post('/api/v1/support/tickets/attachments/upload', [
            'file' => $file,
        ]);

        $response->assertStatus(201)
            ->assertJsonStructure([
                'data' => ['storage_path', 'filename', 'mime_type', 'size_bytes'],
            ])
            ->assertJsonPath('data.filename', 'report.pdf')
            ->assertJsonPath('data.mime_type', 'application/pdf');

        Storage::disk('r2')->assertExists((string) $response->json('data.storage_path'));
    }

    public function test_platform_operator_can_upload_support_ticket_attachment_via_multipart(): void
    {
        Storage::fake('r2');

        $tenantAdmin = $this->makeTenantAdmin();
        $ticket = SupportTicket::query()->create([
            'organization_id' => (int) $tenantAdmin->organization_id,
            'reported_by_id' => (int) $tenantAdmin->id,
            'subject' => 'Attachment from ops',
            'description' => 'Please review upload.',
            'status' => SupportTicket::STATUS_NOT_STARTED,
            'priority' => SupportTicket::PRIORITY_MEDIUM,
            'is_escalated' => false,
        ]);

        $operator = $this->makeSystemOperator();
        Sanctum::actingAs($operator);

        $file = UploadedFile::fake()->create('screenshot.pdf', 40);

        $response = $this->post("/api/v1/platform/support/tickets/{$ticket->uuid}/attachments/upload", [
            'file' => $file,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.mime_type', 'application/pdf');

        Storage::disk('r2')->assertExists((string) $response->json('data.storage_path'));
    }

    private function makeTenantAdmin(): User
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $org = Organization::factory()->create();
        $user = User::factory()->inOrganization($org)->create([
            'is_platform' => false,
        ]);
        $user->assignRole(UserRole::Admin->value);

        return $user->fresh();
    }

    private function makeSystemOperator(): User
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $user = User::withoutGlobalScope('organization')->create([
            'name' => 'Platform Operator',
            'email' => 'support-operator-'.uniqid('', true).'@test.local',
            'password' => bcrypt('test'),
            'user_type' => 'internal',
            'organization_id' => null,
            'is_platform' => true,
        ]);
        $user->assignRole(UserRole::SystemOperator->value);

        return $user->fresh();
    }
}
