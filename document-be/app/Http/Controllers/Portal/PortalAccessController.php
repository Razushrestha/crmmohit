<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Portal\PortalConsentRequest;
use App\Http\Requests\Portal\PortalOtpStartRequest;
use App\Http\Requests\Portal\PortalOtpVerifyRequest;
use App\Models\DocumentRequest;
use App\Services\Audit\AuditLogger;
use App\Services\Portal\PortalApplicantOtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Throwable;

class PortalAccessController
{
    use ApiResponse;

    public function __construct(
        private readonly PortalApplicantOtpService $otp,
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * Do not interleave `Illuminate\Http\Request` with `DocumentRequest $request`;
     * route model `{request}` is injected in parameter order, which caused the
     * model to be passed into the `Request` type-hint (500).
     */
    public function startOtp(PortalOtpStartRequest $form, DocumentRequest $request): JsonResponse
    {
        if ($block = $this->rejectStaffPreviewToken($form)) {
            return $block;
        }

        $documentRequest = $this->resolveRequest($form, $request);

        $rateKey = 'portal-otp-send:'.$documentRequest->id;
        if (RateLimiter::tooManyAttempts($rateKey, 5)) {
            return $this->failure(
                code: 'rate_limited',
                message: 'Too many verification code requests. Please try again later.',
                status: 429,
                details: ['retry_after_seconds' => RateLimiter::availableIn($rateKey)],
            );
        }

        $payload = $form->validated();

        try {
            $err = $this->otp->startOtp(
                $documentRequest,
                $payload['channel'],
                trim((string) ($payload['value'] ?? '')),
            );
        } catch (Throwable $e) {
            $this->auditLogger->log(
                AuditAction::PortalOtpFailed,
                actor: null,
                actorType: ActorType::Applicant,
                entityType: DocumentRequest::class,
                entityId: $documentRequest->id,
                metadata: ['stage' => 'send', 'error' => $e->getMessage()],
                organizationId: $documentRequest->organization_id,
            );

            return $this->failure(
                code: 'portal_otp_send_failed',
                message: 'Unable to send verification code.',
                status: 500,
            );
        }

        if ($err === 'already_verified') {
            return $this->failure(
                code: 'portal_already_verified',
                message: 'Identity is already verified for this link.',
                status: 422,
            );
        }

        if ($err === 'contact_not_on_file' || $err === 'email_not_on_file' || $err === 'phone_not_on_file') {
            return $this->failure(
                code: $err,
                message: 'Those details do not match this request. Check the email or phone on file with your broker.',
                status: 422,
            );
        }

        if ($err === 'invalid_channel') {
            return $this->failure(
                code: 'invalid_channel',
                message: 'Invalid channel.',
                status: 422,
            );
        }

        RateLimiter::hit($rateKey, 3600);

        $this->auditLogger->log(
            AuditAction::PortalOtpSent,
            actor: null,
            actorType: ActorType::Applicant,
            entityType: DocumentRequest::class,
            entityId: $documentRequest->id,
            afterState: ['channel' => $payload['channel']],
            metadata: [
                'request_uuid' => $documentRequest->uuid,
            ],
            organizationId: $documentRequest->organization_id,
        );

        return $this->success(
            data: [
                'sent' => true,
                'expires_in_seconds' => (int) config('smartdocs.otp.expiry_seconds', 600),
            ],
        );
    }

    public function verifyOtp(PortalOtpVerifyRequest $form, DocumentRequest $request): JsonResponse
    {
        if ($block = $this->rejectStaffPreviewToken($form)) {
            return $block;
        }

        $documentRequest = $this->resolveRequest($form, $request);

        $code = $form->validated()['code'];

        $ok = $this->otp->verifyOtp($documentRequest, $code);
        if (! $ok) {
            $this->auditLogger->log(
                AuditAction::PortalOtpFailed,
                actor: null,
                actorType: ActorType::Applicant,
                entityType: DocumentRequest::class,
                entityId: $documentRequest->id,
                metadata: ['stage' => 'verify', 'outcome' => 'invalid_code'],
                organizationId: $documentRequest->organization_id,
            );

            return $this->failure(
                code: 'portal_otp_invalid',
                message: 'The code is incorrect or has expired. Request a new code.',
                status: 422,
            );
        }

        $this->auditLogger->log(
            AuditAction::PortalOtpVerified,
            actor: null,
            actorType: ActorType::Applicant,
            entityType: DocumentRequest::class,
            entityId: $documentRequest->id,
            afterState: [
                'portal_verified_channel' => $documentRequest->fresh()->portal_verified_channel,
            ],
            metadata: ['request_uuid' => $documentRequest->uuid],
            organizationId: $documentRequest->organization_id,
        );

        return $this->success(data: ['verified' => true]);
    }

    public function consent(PortalConsentRequest $form, DocumentRequest $request): JsonResponse
    {
        if ($block = $this->rejectStaffPreviewToken($form)) {
            return $block;
        }

        $documentRequest = $this->resolveRequest($form, $request);

        if ($documentRequest->portal_identity_verified_at === null) {
            return $this->failure(
                code: 'portal_verification_required',
                message: 'Verify your email or phone before accepting terms.',
                status: 403,
            );
        }

        if ($documentRequest->portal_terms_accepted_at !== null
            && $documentRequest->portal_privacy_accepted_at !== null) {
            return $this->success(data: ['recorded' => true, 'already_recorded' => true]);
        }

        $form->validated();
        $now = now();

        $documentRequest->forceFill([
            'portal_terms_accepted_at' => $now,
            'portal_privacy_accepted_at' => $now,
            'portal_consent_ip' => (string) $form->ip(),
            'portal_consent_user_agent' => Str::limit((string) $form->userAgent(), 500, ''),
        ])->save();

        $this->auditLogger->log(
            AuditAction::PortalConsentRecorded,
            actor: null,
            actorType: ActorType::Applicant,
            entityType: DocumentRequest::class,
            entityId: $documentRequest->id,
            afterState: [
                'portal_terms_accepted_at' => $now->toIso8601String(),
                'portal_privacy_accepted_at' => $now->toIso8601String(),
            ],
            metadata: [
                'request_uuid' => $documentRequest->uuid,
                'portal_verified_identifier' => $documentRequest->portal_verified_identifier,
            ],
            organizationId: $documentRequest->organization_id,
        );

        return $this->success(data: ['recorded' => true, 'already_recorded' => false]);
    }

    private function rejectStaffPreviewToken(Request $http): ?JsonResponse
    {
        if ($http->attributes->get('portalTokenIsStaff')) {
            return $this->failure(
                code: 'portal_staff_preview_read_only',
                message: 'Broker preview links are read-only.',
                status: 403,
            );
        }

        return null;
    }

    private function resolveRequest(Request $http, DocumentRequest $request): DocumentRequest
    {
        $fromAttr = $http->attributes->get('portalRequest');
        if ($fromAttr instanceof DocumentRequest) {
            return $fromAttr;
        }

        return $request;
    }
}
