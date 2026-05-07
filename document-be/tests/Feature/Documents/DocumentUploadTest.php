<?php

namespace Tests\Feature\Documents;

use App\Domain\Enums\UserRole;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use App\Services\Storage\PresignedUrl;
use App\Services\Storage\PresignedUrlResult;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Mockery;
use Tests\TestCase;

class DocumentUploadTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    public function test_issue_upload_url_returns_presigned_put(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create([
            'request_id' => $request->id,
            'max_size_mb' => 20,
        ]);

        // Swap the presigner with a stub so we don't hit R2 in tests.
        $fakeResult = new PresignedUrlResult(
            url: 'https://r2.fake/key?x-amz-signature=abc',
            method: 'PUT',
            headers: ['Content-Type' => 'application/pdf'],
            expiresAt: now()->addMinutes(10),
            storagePath: "org-{$org->id}/documents/{$document->id}/abc.pdf",
        );

        $mock = Mockery::mock(PresignedUrl::class);
        $mock->shouldReceive('buildKey')->once()->andReturn($fakeResult->storagePath);
        $mock->shouldReceive('issueUpload')->once()->andReturn($fakeResult);
        $this->app->instance(PresignedUrl::class, $mock);

        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/documents/{$document->uuid}/upload-url", [
            'filename' => 'payslip.pdf',
            'content_type' => 'application/pdf',
            'size_bytes' => 1024,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.method', 'PUT')
            ->assertJsonPath('data.url', 'https://r2.fake/key?x-amz-signature=abc')
            ->assertJsonPath('data.storage_path', $fakeResult->storagePath);
    }

    public function test_issue_upload_url_rejects_oversized_file(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create([
            'request_id' => $request->id,
            'max_size_mb' => 5,
        ]);

        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/documents/{$document->uuid}/upload-url", [
            'filename' => 'big.pdf',
            'content_type' => 'application/pdf',
            'size_bytes' => 10 * 1024 * 1024,
        ]);

        $response->assertStatus(422);
    }

    public function test_finalise_registers_file_and_marks_submitted(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create(['request_id' => $request->id]);

        Storage::fake('r2');
        $storagePath = "org-{$org->id}/documents/{$document->id}/stub.pdf";
        Storage::disk('r2')->put($storagePath, '%PDF-1.4 stub');

        Sanctum::actingAs($broker);

        $response = $this->postJson("/api/v1/documents/{$document->uuid}/files", [
            'storage_path' => $storagePath,
            'filename' => 'payslip.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => strlen('%PDF-1.4 stub'),
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.version', 1)
            ->assertJsonPath('data.is_active', true);

        $this->assertSame(Document::STATUS_SUBMITTED, $document->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'file.uploaded']);
        $this->assertSame(1, DocumentFile::query()->count());
    }

    public function test_finalise_creates_new_version_and_deactivates_previous(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create(['request_id' => $request->id]);

        Storage::fake('r2');
        $v1Path = "org-{$org->id}/documents/{$document->id}/v1.pdf";
        $v2Path = "org-{$org->id}/documents/{$document->id}/v2.pdf";
        Storage::disk('r2')->put($v1Path, 'v1');
        Storage::disk('r2')->put($v2Path, 'v2');

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/documents/{$document->uuid}/files", [
            'storage_path' => $v1Path,
            'filename' => 'payslip.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 2,
        ])->assertStatus(201);

        $second = $this->postJson("/api/v1/documents/{$document->uuid}/files", [
            'storage_path' => $v2Path,
            'filename' => 'payslip-v2.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 2,
        ]);

        $second->assertStatus(201)->assertJsonPath('data.version', 2);

        $this->assertSame(1, DocumentFile::query()->where('is_active', true)->count());
        $this->assertSame(2, DocumentFile::query()->count());
    }

    public function test_finalise_rejects_storage_path_outside_document_scope(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create(['request_id' => $request->id]);

        Storage::fake('r2');
        Storage::disk('r2')->put('org-999/documents/999/foreign.pdf', '%PDF-1.4 stub');

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/documents/{$document->uuid}/files", [
            'storage_path' => 'org-999/documents/999/foreign.pdf',
            'filename' => 'payslip.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => strlen('%PDF-1.4 stub'),
        ])->assertStatus(422);
    }

    public function test_download_url_returns_presigned_get_for_active_file(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create([
            'request_id' => $request->id,
            'status' => Document::STATUS_APPROVED,
        ]);

        $document->files()->create([
            'version' => 1,
            'is_active' => true,
            'filename' => 'a.pdf',
            'storage_path' => 'org/1/doc/1/f.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 10,
            'virus_scan_status' => DocumentFile::VIRUS_SCAN_CLEAN,
            'uploaded_at' => now(),
        ]);

        $get = new PresignedUrlResult(
            url: 'https://r2.fake/get?sig=1',
            method: 'GET',
            headers: [],
            expiresAt: now()->addMinutes(5),
            storagePath: 'org/1/doc/1/f.pdf',
        );
        $mock = Mockery::mock(PresignedUrl::class);
        $mock->shouldReceive('issueDownload')->once()->andReturn($get);
        $this->app->instance(PresignedUrl::class, $mock);

        Sanctum::actingAs($broker);

        $this->getJson("/api/v1/documents/{$document->uuid}/download-url")
            ->assertOk()
            ->assertJsonPath('data.method', 'GET')
            ->assertJsonPath('data.url', 'https://r2.fake/get?sig=1');
    }

    public function test_download_url_respects_attachment_disposition_query_param(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create([
            'request_id' => $request->id,
            'status' => Document::STATUS_APPROVED,
        ]);

        $document->files()->create([
            'version' => 1,
            'is_active' => true,
            'filename' => "unsafe\r\nname.pdf",
            'storage_path' => 'org/1/doc/1/f.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 10,
            'virus_scan_status' => DocumentFile::VIRUS_SCAN_CLEAN,
            'uploaded_at' => now(),
        ]);

        $get = new PresignedUrlResult(
            url: 'https://r2.fake/get?sig=attach',
            method: 'GET',
            headers: [],
            expiresAt: now()->addMinutes(5),
            storagePath: 'org/1/doc/1/f.pdf',
        );
        $mock = Mockery::mock(PresignedUrl::class);
        $mock->shouldReceive('issueDownload')
            ->once()
            ->with('org/1/doc/1/f.pdf', 300, Mockery::type('string'), false)
            ->andReturn($get);
        $this->app->instance(PresignedUrl::class, $mock);

        Sanctum::actingAs($broker);

        $this->getJson("/api/v1/documents/{$document->uuid}/download-url?disposition=attachment")
            ->assertOk()
            ->assertJsonPath('data.method', 'GET')
            ->assertJsonPath('data.url', 'https://r2.fake/get?sig=attach');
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

    /**
     * @return array{0: Organization, 1: User}
     */
    private function adminIn(): array
    {
        $org = Organization::factory()->create();
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        return [$org, $admin];
    }

    public function test_requests_index_includes_document_active_file(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create(['request_id' => $request->id]);

        Storage::fake('r2');
        $storagePath = "org-{$org->id}/documents/{$document->id}/stub.pdf";
        Storage::disk('r2')->put($storagePath, '%PDF-1.4 stub');

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/documents/{$document->uuid}/files", [
            'storage_path' => $storagePath,
            'filename' => 'payslip.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => strlen('%PDF-1.4 stub'),
        ])->assertStatus(201);

        $list = $this->getJson('/api/v1/requests?per_page=10')->assertOk()->json('data.items');
        $this->assertIsArray($list);
        $this->assertSame($document->uuid, $list[0]['documents'][0]['id']);
        $this->assertNotNull($list[0]['documents'][0]['active_file']);
        $this->assertSame('payslip.pdf', $list[0]['documents'][0]['active_file']['filename']);
    }

    public function test_admin_can_clear_document_submission(): void
    {
        [$org, $admin] = $this->adminIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $admin->id, 'created_by_id' => $admin->id])
            ->create();
        $document = Document::factory()->create(['request_id' => $request->id]);

        Storage::fake('r2');
        $storagePath = "org-{$org->id}/documents/{$document->id}/stub.pdf";
        Storage::disk('r2')->put($storagePath, '%PDF-1.4 stub');

        Sanctum::actingAs($admin);

        $this->postJson("/api/v1/documents/{$document->uuid}/files", [
            'storage_path' => $storagePath,
            'filename' => 'payslip.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => strlen('%PDF-1.4 stub'),
        ])->assertStatus(201);

        $this->deleteJson("/api/v1/documents/{$document->uuid}")
            ->assertOk()
            ->assertJsonPath('data.cleared', true);

        $this->assertSame(Document::STATUS_REQUESTED, $document->fresh()->status);
        $this->assertSame(0, DocumentFile::query()->where('document_id', $document->id)->count());
    }

    public function test_broker_cannot_clear_document_submission(): void
    {
        [$org, $broker] = $this->brokerIn();
        $request = DocumentRequest::factory()->for($org)
            ->state(['assigned_broker_id' => $broker->id, 'created_by_id' => $broker->id])
            ->create();
        $document = Document::factory()->create(['request_id' => $request->id]);

        Storage::fake('r2');
        $storagePath = "org-{$org->id}/documents/{$document->id}/stub.pdf";
        Storage::disk('r2')->put($storagePath, '%PDF-1.4 stub');

        Sanctum::actingAs($broker);

        $this->postJson("/api/v1/documents/{$document->uuid}/files", [
            'storage_path' => $storagePath,
            'filename' => 'payslip.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => strlen('%PDF-1.4 stub'),
        ])->assertStatus(201);

        $this->deleteJson("/api/v1/documents/{$document->uuid}")
            ->assertStatus(403);
    }
}
