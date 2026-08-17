<?php

namespace Tests\Unit;

use App\Models\DocumentRequest;
use App\Services\Portal\PortalTokenService;
use PHPUnit\Framework\TestCase;

class PortalTokenServiceTest extends TestCase
{
    private PortalTokenService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = new PortalTokenService('base64:'.base64_encode('unit-test-secret-that-is-long-enough'));
    }

    public function test_issue_returns_verifiable_token(): void
    {
        $request = $this->fakeRequest('11111111-1111-4111-8111-111111111111');
        $token = $this->service->issue($request, 60);

        $this->assertTrue($this->service->verify($token->token, $request->uuid));
    }

    public function test_verify_rejects_unknown_request(): void
    {
        $request = $this->fakeRequest('11111111-1111-4111-8111-111111111111');
        $token = $this->service->issue($request, 60);

        $this->assertFalse($this->service->verify($token->token, '22222222-2222-4222-8222-222222222222'));
    }

    public function test_verify_rejects_tampered_token(): void
    {
        $request = $this->fakeRequest('11111111-1111-4111-8111-111111111111');
        $token = $this->service->issue($request, 60);

        // Flip one character inside the token.
        $tampered = substr($token->token, 0, -3).'aaa';
        $this->assertFalse($this->service->verify($tampered, $request->uuid));
    }

    public function test_verify_rejects_expired_token(): void
    {
        $request = $this->fakeRequest('11111111-1111-4111-8111-111111111111');
        $token = $this->service->issue($request, -10); // Already expired.

        $this->assertFalse($this->service->verify($token->token, $request->uuid));
    }

    public function test_different_secrets_produce_incompatible_tokens(): void
    {
        $request = $this->fakeRequest('11111111-1111-4111-8111-111111111111');
        $token = $this->service->issue($request, 60);

        $other = new PortalTokenService('different-secret');
        $this->assertFalse($other->verify($token->token, $request->uuid));
    }

    public function test_issue_staff_preview_is_distinct_from_applicant_and_gets_classified(): void
    {
        $request = $this->fakeRequest('11111111-1111-4111-8111-111111111111');
        $staff = $this->service->issueStaffPreview($request, 60);
        $applicant = $this->service->issue($request, 60);

        $this->assertNotSame($staff->token, $applicant->token);
        $this->assertSame(PortalTokenService::KIND_STAFF_PREVIEW, $this->service->tokenKind($staff->token, $request->uuid));
        $this->assertSame(PortalTokenService::KIND_APPLICANT, $this->service->tokenKind($applicant->token, $request->uuid));
    }

    private function fakeRequest(string $uuid): DocumentRequest
    {
        $request = new DocumentRequest;
        $request->uuid = $uuid;

        return $request;
    }
}
