<?php

namespace Tests\Feature\Portal;

use App\Domain\Enums\UserRole;
use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\InProgress;
use App\Domain\Requests\States\Sent;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use App\Services\Portal\PortalTokenService;
use App\Services\Storage\PresignedUrl;
use App\Services\Storage\PresignedUrlResult;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Mockery;
use Tests\TestCase;

class PortalUploadTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    public function test_portal_can_request_presigned_upload_url(): void
    {
        [$request, $document, $token] = $this->bootstrap();

        $fake = new PresignedUrlResult(
            url: 'https://r2.fake/key?x-amz-signature=abc',
            method: 'PUT',
            headers: ['Content-Type' => 'application/pdf'],
            expiresAt: now()->addMinutes(10),
            storagePath: "org/{$request->organization_id}/documents/{$document->id}/key.pdf",
        );

        $mock = Mockery::mock(PresignedUrl::class);
        $mock->shouldReceive('buildKey')->once()->andReturn($fake->storagePath);
        $mock->shouldReceive('issueUpload')->once()->andReturn($fake);
        $this->app->instance(PresignedUrl::class, $mock);

        $response = $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$document->uuid}/upload-url?token={$token}",
            [
                'filename' => 'payslip.pdf',
                'content_type' => 'application/pdf',
                'size_bytes' => 1024,
            ],
        );

        $response->assertStatus(201)
            ->assertJsonPath('data.method', 'PUT')
            ->assertJsonPath('data.storage_path', $fake->storagePath);
    }

    public function test_portal_presign_works_when_unrelated_broker_session_is_active(): void
    {
        $foreignOrg = Organization::factory()->create();
        $foreignBroker = User::factory()->inOrganization($foreignOrg)->create();
        $foreignBroker->assignRole(UserRole::Broker->value);
        Sanctum::actingAs($foreignBroker);

        [$request, $document, $token] = $this->bootstrap();

        $fake = new PresignedUrlResult(
            url: 'https://r2.fake/key?x-amz-signature=abc',
            method: 'PUT',
            headers: ['Content-Type' => 'application/pdf'],
            expiresAt: now()->addMinutes(10),
            storagePath: "org/{$request->organization_id}/documents/{$document->id}/key.pdf",
        );

        $mock = Mockery::mock(PresignedUrl::class);
        $mock->shouldReceive('buildKey')->once()->andReturn($fake->storagePath);
        $mock->shouldReceive('issueUpload')->once()->andReturn($fake);
        $this->app->instance(PresignedUrl::class, $mock);

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$document->uuid}/upload-url",
            [
                'filename' => 'payslip.pdf',
                'content_type' => 'application/pdf',
                'size_bytes' => 1024,
            ],
            ['Authorization' => 'Portal '.$token],
        )
            ->assertStatus(201)
            ->assertJsonPath('data.method', 'PUT');
    }

    public function test_portal_rejects_upload_for_other_requests_document(): void
    {
        [$request, , $token] = $this->bootstrap();

        // Second request in the same org with its own document.
        $otherRequest = DocumentRequest::factory()
            ->for($request->organization)
            ->create([
                'assigned_broker_id' => $request->assigned_broker_id,
                'created_by_id' => $request->created_by_id,
            ]);
        $otherDoc = Document::factory()->create([
            'request_id' => $otherRequest->id,
            'name' => 'Bank Statement',
            'is_required' => true,
        ]);

        // Scoped route binding enforces the document is a child of the
        // URL-scoped request, so the hostile URL resolves to 404 — which is
        // exactly the behaviour we want (no enumeration of other requests'
        // documents).
        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$otherDoc->uuid}/upload-url?token={$token}",
            [
                'filename' => 'bank.pdf',
                'content_type' => 'application/pdf',
                'size_bytes' => 1024,
            ],
        )->assertStatus(404);
    }

    public function test_portal_finalise_advances_state_and_creates_file(): void
    {
        [$request, $document, $token] = $this->bootstrap();

        Storage::fake('r2');
        $storagePath = "org-{$request->organization_id}/documents/{$document->id}/portal.pdf";
        Storage::disk('r2')->put($storagePath, '%PDF stub');

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$document->uuid}/files?token={$token}",
            [
                'storage_path' => $storagePath,
                'filename' => 'payslip.pdf',
                'mime_type' => 'application/pdf',
                'size_bytes' => strlen('%PDF stub'),
            ],
        )->assertStatus(201)
            ->assertJsonPath('data.version', 1);

        $fresh = $request->fresh();

        // Single required doc was submitted → we auto-advance from Sent →
        // InProgress → AwaitingReview in one pass.
        $this->assertTrue(
            $fresh->state instanceof InProgress || $fresh->state instanceof AwaitingReview,
            'Expected state to advance from Sent to InProgress or AwaitingReview, got: '.(string) $fresh->state,
        );
        $this->assertSame(Document::STATUS_SUBMITTED, $document->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'file.uploaded']);
    }

    public function test_portal_finalise_accepts_image_uploads_without_failing(): void
    {
        [$request, $document, $token] = $this->bootstrap();

        Storage::fake('r2');
        $png = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7qkAAAAASUVORK5CYII=',
            true,
        );
        $this->assertIsString($png);
        $storagePath = "org-{$request->organization_id}/documents/{$document->id}/portal.png";
        Storage::disk('r2')->put($storagePath, $png);

        $response = $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$document->uuid}/files?token={$token}",
            [
                'storage_path' => $storagePath,
                'filename' => 'payslip.png',
                'mime_type' => 'image/png',
                'size_bytes' => strlen($png),
            ],
        );

        $response->assertStatus(201)
            ->assertJsonPath('data.version', 1);

        $mime = (string) $response->json('data.mime_type');
        $this->assertContains($mime, ['image/png', 'application/pdf']);
    }

    public function test_portal_finalise_rejects_storage_path_outside_document_scope(): void
    {
        [$request, $document, $token] = $this->bootstrap();

        Storage::fake('r2');
        Storage::disk('r2')->put('org-999/documents/999/foreign.pdf', '%PDF stub');

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$document->uuid}/files?token={$token}",
            [
                'storage_path' => 'org-999/documents/999/foreign.pdf',
                'filename' => 'payslip.pdf',
                'mime_type' => 'application/pdf',
                'size_bytes' => strlen('%PDF stub'),
            ],
        )->assertStatus(422);
    }

    public function test_resubmitting_rejected_document_moves_request_back_to_awaiting_review(): void
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        $now = now();
        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => InProgress::class,
            'sent_at' => $now,
            'portal_identity_verified_at' => $now,
            'portal_terms_accepted_at' => $now,
            'portal_privacy_accepted_at' => $now,
        ]);

        $document = Document::factory()->create([
            'request_id' => $request->id,
            'name' => 'Payslip',
            'is_required' => true,
            'status' => Document::STATUS_REJECTED,
        ]);

        $token = app(PortalTokenService::class)->issue($request)->token;

        Storage::fake('r2');
        $storagePath = "org-{$request->organization_id}/documents/{$document->id}/resubmitted.pdf";
        Storage::disk('r2')->put($storagePath, '%PDF replacement');

        $this->postJson(
            "/api/v1/portal/requests/{$request->uuid}/documents/{$document->uuid}/files?token={$token}",
            [
                'storage_path' => $storagePath,
                'filename' => 'replacement.pdf',
                'mime_type' => 'application/pdf',
                'size_bytes' => strlen('%PDF replacement'),
            ],
        )->assertStatus(201);

        $request->refresh();
        $this->assertInstanceOf(AwaitingReview::class, $request->state);
        $this->assertSame(Document::STATUS_SUBMITTED, $document->fresh()->status);
    }

    public function test_portal_blocks_upload_url_when_past_due_and_org_disallows_late_uploads(): void
    {
        [$documentRequest, $document, $token] = $this->bootstrapPastDue(strictOrg: true);

        $this->postJson(
            "/api/v1/portal/requests/{$documentRequest->uuid}/documents/{$document->uuid}/upload-url?token={$token}",
            [
                'filename' => 'late.pdf',
                'content_type' => 'application/pdf',
                'size_bytes' => 1024,
            ],
        )
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'portal.due_date_passed');
    }

    public function test_portal_allows_upload_url_when_past_due_by_default_org_setting(): void
    {
        [$documentRequest, $document, $token] = $this->bootstrapPastDue(strictOrg: false);

        $fake = new PresignedUrlResult(
            url: 'https://r2.fake/key?x-amz-signature=abc',
            method: 'PUT',
            headers: ['Content-Type' => 'application/pdf'],
            expiresAt: now()->addMinutes(10),
            storagePath: "org/{$documentRequest->organization_id}/documents/{$document->id}/late.pdf",
        );

        $mock = Mockery::mock(PresignedUrl::class);
        $mock->shouldReceive('buildKey')->once()->andReturn($fake->storagePath);
        $mock->shouldReceive('issueUpload')->once()->andReturn($fake);
        $this->app->instance(PresignedUrl::class, $mock);

        $this->postJson(
            "/api/v1/portal/requests/{$documentRequest->uuid}/documents/{$document->uuid}/upload-url?token={$token}",
            [
                'filename' => 'late.pdf',
                'content_type' => 'application/pdf',
                'size_bytes' => 1024,
            ],
        )->assertStatus(201);
    }

    public function test_portal_blocks_upload_when_request_disallows_late_even_if_org_allows(): void
    {
        [$documentRequest, $document, $token] = $this->bootstrapPastDue(false, [
            'allow_portal_upload_after_due_at' => false,
        ]);

        $this->postJson(
            "/api/v1/portal/requests/{$documentRequest->uuid}/documents/{$document->uuid}/upload-url?token={$token}",
            [
                'filename' => 'late.pdf',
                'content_type' => 'application/pdf',
                'size_bytes' => 1024,
            ],
        )
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'portal.due_date_passed');
    }

    /**
     * @return array{0: DocumentRequest, 1: Document, 2: string}
     */
    private function bootstrap(): array
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        $now = now();
        $request = DocumentRequest::factory()->for($org)->create([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Sent::class,
            'sent_at' => $now,
            'portal_identity_verified_at' => $now,
            'portal_terms_accepted_at' => $now,
            'portal_privacy_accepted_at' => $now,
        ]);

        $document = Document::factory()->create([
            'request_id' => $request->id,
            'name' => 'Payslip',
            'is_required' => true,
            'status' => Document::STATUS_REQUESTED,
        ]);

        $token = app(PortalTokenService::class)->issue($request)->token;

        return [$request->fresh(), $document, $token];
    }

    /**
     * @return array{0: DocumentRequest, 1: Document, 2: string}
     */
    private function bootstrapPastDue(bool $strictOrg, array $requestOverrides = []): array
    {
        $org = Organization::factory()->create([
            'settings' => $strictOrg ? [
                'documents' => ['allow_portal_upload_after_due_at' => false],
            ] : [],
        ]);
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        $now = now();
        $request = DocumentRequest::factory()->for($org)->create(array_merge([
            'assigned_broker_id' => $broker->id,
            'created_by_id' => $broker->id,
            'state' => Sent::class,
            'sent_at' => $now->copy()->subDays(3),
            'due_at' => $now->copy()->subDay(),
            'portal_identity_verified_at' => $now,
            'portal_terms_accepted_at' => $now,
            'portal_privacy_accepted_at' => $now,
        ], $requestOverrides));

        $document = Document::factory()->create([
            'request_id' => $request->id,
            'name' => 'Payslip',
            'is_required' => true,
            'status' => Document::STATUS_REQUESTED,
        ]);

        $token = app(PortalTokenService::class)->issue($request)->token;

        return [$request->fresh(), $document, $token];
    }
}
