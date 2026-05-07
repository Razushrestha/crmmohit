<?php

namespace App\Support\Concerns;

use App\Domain\Enums\AccessScope;
use App\Models\Organization;
use App\Support\Access\RequestAccessContext;
use App\Support\Tenancy\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

trait BelongsToOrganization
{
    public static function bootBelongsToOrganization(): void
    {
        static::creating(function (Model $model): void {
            if (empty($model->organization_id)) {
                $orgId = app(TenantContext::class)->organizationId();

                if ($orgId !== null) {
                    $model->organization_id = $orgId;
                }
            }
        });

        static::addGlobalScope('organization', function (Builder $builder): void {
            $context = self::tryRequestAccess();
            if ($context !== null && $context->isInitialized()) {
                $table = $builder->getModel()->getTable();
                match ($context->scope()) {
                    AccessScope::PlatformUnrestricted => null,
                    AccessScope::Scoping => self::applyTenantWhere($builder, $table, app(TenantContext::class)->organizationId()),
                    AccessScope::Denied => $builder->whereRaw('0 = 1'),
                };

                return;
            }

            // Console / code paths without SetRequestAccessContext: legacy tenant filter only.
            $orgId = app(TenantContext::class)->organizationId();
            if ($orgId !== null) {
                $builder->where($builder->getModel()->getTable().'.organization_id', $orgId);
            }
        });
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    private static function tryRequestAccess(): ?RequestAccessContext
    {
        if (! app()->bound(RequestAccessContext::class)) {
            return null;
        }

        return app(RequestAccessContext::class);
    }

    private static function applyTenantWhere(Builder $builder, string $table, ?int $orgId): void
    {
        if ($orgId === null) {
            $builder->whereRaw('0 = 1');

            return;
        }
        $builder->where($table.'.organization_id', $orgId);
    }
}
