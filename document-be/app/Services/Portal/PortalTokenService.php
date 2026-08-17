<?php

namespace App\Services\Portal;

use App\Models\DocumentRequest;
use Illuminate\Support\Carbon;

/**
 * Stateless HMAC token service used to authenticate applicants on the
 * public portal surface.
 *
 * A token is: base64url( body.sig ) where
 *   body = sprintf('%s:%d', $request->uuid, $expiresAtUnix)
 *   sig  = hmac_sha256( body, APP_KEY )
 *
 * We deliberately use a custom token (vs Laravel signed routes) because the
 * portal front-door is the Next.js frontend, not Laravel itself — the token
 * needs to ride in the URL, hop the origin, and later authenticate API calls.
 *
 * Security properties:
 *   - Cannot be forged without APP_KEY (shared secret).
 *   - Cannot be replayed past the embedded expiry.
 *   - Each token is bound to a specific request UUID.
 *   - Revocation is by short TTL + rotating APP_KEY; there is no deny-list.
 *
 * Applicant tokens use body `{uuid}:{exp}`. Staff preview tokens (broker dashboard
 * only) use `staff:{uuid}:{exp}` so the same HMAC key yields a distinct surface.
 */
class PortalTokenService
{
    public const KIND_APPLICANT = 'applicant';

    public const KIND_STAFF_PREVIEW = 'staff';

    public function __construct(private readonly string $appKey) {}

    public function issue(DocumentRequest $request, ?int $ttlSeconds = null): PortalToken
    {
        $ttl = $ttlSeconds ?? (int) config('portal.token_ttl', 60 * 60 * 24 * 30);
        $expiresAt = Carbon::now()->addSeconds($ttl);

        $body = $this->applicantBody($request->uuid, $expiresAt->timestamp);
        $signature = $this->sign($body);

        return new PortalToken(
            token: $this->encode($body.'.'.$signature),
            expiresAt: $expiresAt,
        );
    }

    /**
     * Read-only broker preview: short TTL, not sent to applicants.
     */
    public function issueStaffPreview(DocumentRequest $request, ?int $ttlSeconds = null): PortalToken
    {
        $ttl = $ttlSeconds ?? (int) config('portal.staff_preview_token_ttl', 60 * 60 * 2);
        $expiresAt = Carbon::now()->addSeconds($ttl);

        $body = $this->staffBody($request->uuid, $expiresAt->timestamp);
        $signature = $this->sign($body);

        return new PortalToken(
            token: $this->encode($body.'.'.$signature),
            expiresAt: $expiresAt,
        );
    }

    /**
     * Build the magic-link URL the applicant receives in their invitation.
     */
    public function magicLink(DocumentRequest $request, ?int $ttlSeconds = null): string
    {
        $token = $this->issue($request, $ttlSeconds);
        $base = rtrim((string) config('portal.url'), '/');

        return sprintf('%s/portal/%s?token=%s', $base, $request->uuid, $token->token);
    }

    public function magicStaffLink(DocumentRequest $request, ?int $ttlSeconds = null): string
    {
        $token = $this->issueStaffPreview($request, $ttlSeconds);
        $base = rtrim((string) config('portal.url'), '/');

        return sprintf('%s/portal/%s?token=%s', $base, $request->uuid, $token->token);
    }

    /**
     * Verify a token against a request uuid. Returns `true` only if the
     * token is well-formed, valid for this request, and not expired.
     */
    public function verify(string $token, string $requestUuid): bool
    {
        return $this->tokenKind($token, $requestUuid) !== false;
    }

    /**
     * @return false|self::KIND_*
     */
    public function tokenKind(string $token, string $requestUuid): false|string
    {
        $decoded = $this->decode($token);
        if ($decoded === null) {
            return false;
        }

        [$body, $sig] = $decoded;

        $expected = $this->sign($body);
        if (! hash_equals($expected, $sig)) {
            return false;
        }

        if (str_starts_with($body, 'staff:')) {
            if (preg_match('/^staff:([0-9a-fA-F-]{36}):(\d+)$/', $body, $m) !== 1) {
                return false;
            }
            if (! hash_equals($requestUuid, $m[1])) {
                return false;
            }
            if ((int) $m[2] < Carbon::now()->timestamp) {
                return false;
            }

            return self::KIND_STAFF_PREVIEW;
        }

        if (preg_match('/^([0-9a-fA-F-]{36}):(\d+)$/', $body, $m) === 1) {
            if (! hash_equals($requestUuid, $m[1])) {
                return false;
            }
            if ((int) $m[2] < Carbon::now()->timestamp) {
                return false;
            }

            return self::KIND_APPLICANT;
        }

        return false;
    }

    private function applicantBody(string $uuid, int $expiresAtUnix): string
    {
        return sprintf('%s:%d', $uuid, $expiresAtUnix);
    }

    private function staffBody(string $uuid, int $expiresAtUnix): string
    {
        return sprintf('staff:%s:%d', $uuid, $expiresAtUnix);
    }

    private function sign(string $body): string
    {
        return hash_hmac('sha256', $body, $this->resolveKey());
    }

    /** @return array{0:string,1:string}|null */
    private function decode(string $token): ?array
    {
        $raw = base64_decode(strtr($token, '-_', '+/'), true);
        if ($raw === false) {
            return null;
        }
        $parts = explode('.', $raw, 2);
        if (count($parts) !== 2) {
            return null;
        }

        return [$parts[0], $parts[1]];
    }

    private function encode(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    private function resolveKey(): string
    {
        $key = $this->appKey;

        // APP_KEY is typically `base64:<...>` in Laravel. Decode so we sign
        // with the raw bytes rather than the base64 wrapper.
        if (str_starts_with($key, 'base64:')) {
            $decoded = base64_decode(substr($key, 7), true);

            return $decoded !== false ? $decoded : $key;
        }

        return $key;
    }
}
