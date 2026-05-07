<?php

namespace App\Http\Middleware;

use App\Models\DocumentRequest;
use App\Services\Portal\PortalTokenService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

/**
 * Authenticates a portal (applicant) request.
 *
 * Reads the token from either:
 *   - `Authorization: Portal <token>` header (preferred from BFF-to-API)
 *   - `?token=<token>` query (only used by the applicant's first hit)
 *
 * Attaches the verified `DocumentRequest` to the HTTP request under
 * the `portalRequest` attribute so controllers can resolve it without
 * a second lookup.
 */
class EnsurePortalAccess
{
    public function __construct(private readonly PortalTokenService $tokens) {}

    public function handle(Request $request, Closure $next): SymfonyResponse
    {
        $uuid = $this->resolveUuid($request);
        $token = $this->resolveToken($request);

        if ($uuid === null || $token === null) {
            return $this->unauthorized('Missing portal token.');
        }

        $documentRequest = DocumentRequest::query()
            ->withoutGlobalScope('organization')
            ->where('uuid', $uuid)
            ->first();

        if ($documentRequest === null) {
            return $this->unauthorized('Invalid portal link.');
        }

        $tokenKind = $this->tokens->tokenKind($token, $uuid);
        if ($tokenKind === false) {
            return $this->unauthorized('This link has expired. Ask your broker to send a new one.');
        }

        if ((string) $documentRequest->state === 'archived') {
            return $this->unauthorized('This request has been archived.');
        }

        $request->attributes->set('portalRequest', $documentRequest);
        $request->attributes->set(
            'portalTokenIsStaff',
            $tokenKind === PortalTokenService::KIND_STAFF_PREVIEW,
        );

        return $next($request);
    }

    private function resolveUuid(Request $request): ?string
    {
        $route = $request->route();
        if ($route === null) {
            return null;
        }

        // Route model binding may have already resolved `{request}` to a
        // DocumentRequest instance. Walk through the parameter in its raw
        // form when available, otherwise fall back to the resolved model's
        // UUID. This keeps the middleware resilient to binding order.
        $param = $route->parameter('request') ?? $route->parameter('requestUuid');

        if ($param instanceof DocumentRequest) {
            return $param->uuid;
        }

        return is_string($param) && $param !== '' ? $param : null;
    }

    private function resolveToken(Request $request): ?string
    {
        $header = $request->headers->get('Authorization', '');
        if (str_starts_with($header, 'Portal ')) {
            return trim(substr($header, 7)) ?: null;
        }

        $query = $request->query('token');

        return is_string($query) && $query !== '' ? $query : null;
    }

    private function unauthorized(string $message): SymfonyResponse
    {
        return response()->json([
            'error' => [
                'code' => 'portal_unauthorized',
                'message' => $message,
            ],
        ], Response::HTTP_UNAUTHORIZED);
    }
}
