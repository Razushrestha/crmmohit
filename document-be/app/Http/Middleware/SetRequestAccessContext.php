<?php

namespace App\Http\Middleware;

use App\Domain\Enums\AccessScope;
use App\Domain\Enums\AppPermission;
use App\Domain\Enums\AuditAction;
use App\Domain\Enums\ActorType;
use App\Models\Organization;
use App\Services\Audit\AuditLogger;
use App\Support\Access\RequestAccessContext;
use App\Support\Tenancy\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Resolves per-request tenant scoping: org users, platform operators (all-tenant
 * or acting-as-tenant), and fail-closed "denied" when there is no valid scope.
 */
final class SetRequestAccessContext
{
    public function __construct(
        private readonly TenantContext $tenantContext,
        private readonly RequestAccessContext $requestAccess,
        private readonly AuditLogger $auditLogger,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $this->tenantContext->clear();
        $this->requestAccess->setScope(null);

        $user = $request->user();
        if ($user === null) {
            return $next($request);
        }

        if ($user->isPlatformOperator()) {
            if ($this->isPlatformApiPath($request)) {
                abort_unless($user->can(AppPermission::PlatformTenantsRead->value), 403, 'Not allowed to use platform APIs.');

                $this->requestAccess->setScope(AccessScope::PlatformUnrestricted);

                return $next($request);
            }

            $actingUuid = $request->header('X-Acting-Organization-Uuid');
            if (is_string($actingUuid) && $actingUuid !== '') {
                abort_unless($user->can(AppPermission::PlatformTenantsImpersonate->value), 403, 'Not allowed to act as a tenant organization.');

                $organization = Organization::query()
                    ->where('uuid', $actingUuid)
                    ->first();
                abort_if($organization === null, 400, 'Unknown organization.');

                $this->tenantContext->setOrganizationId((int) $organization->id);
                $this->requestAccess->setScope(AccessScope::Scoping);

                $this->auditLogger->log(
                    AuditAction::PlatformActingAsOrganization,
                    $user,
                    ActorType::User,
                    'organization',
                    (string) $organization->uuid,
                    null,
                    null,
                    [
                        'http_path' => $request->path(),
                        'http_method' => $request->method(),
                        'organization_uuid' => (string) $organization->uuid,
                    ],
                    (int) $organization->id,
                );

                return $next($request);
            }

            $this->requestAccess->setScope(AccessScope::Denied);

            return $next($request);
        }

        if ($user->organization_id === null) {
            $this->requestAccess->setScope(AccessScope::Denied);

            return $next($request);
        }

        $this->tenantContext->setOrganizationId((int) $user->organization_id);
        $this->requestAccess->setScope(AccessScope::Scoping);

        return $next($request);
    }

    private function isPlatformApiPath(Request $request): bool
    {
        $path = $request->path();

        return str_starts_with($path, 'api/v1/platform') || str_starts_with($path, 'v1/platform');
    }
}
