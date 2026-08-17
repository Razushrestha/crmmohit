<?php

namespace App\Domain\Enums;

/**
 * Canonical Spatie permission names (guard {@see User::$guard_name}).
 * Use with <code>$user->can(AppPermission::X->value)</code> and route middleware.
 */
enum AppPermission: string
{
    case OrganizationsView = 'organizations.view';
    case OrganizationsManage = 'organizations.manage';
    case UsersView = 'users.view';
    case UsersManage = 'users.manage';
    case RequestsView = 'requests.view';
    case RequestsCreate = 'requests.create';
    case RequestsUpdate = 'requests.update';
    case RequestsReview = 'requests.review';
    case DocumentsView = 'documents.view';
    case DocumentsUpload = 'documents.upload';
    case DocumentsReview = 'documents.review';
    /** Remove applicant uploads from a checklist item (storage + DB); resets line to requested. */
    case DocumentsDelete = 'documents.delete';
    case AuditView = 'audit.view';
    /** List and restore soft-deleted document requests and templates (tenant). */
    case RecycleBinView = 'recycle_bin.view';
    /** Permanently remove items from the recycle bin (admin-level). */
    case RecycleBinPurge = 'recycle_bin.purge';
    case PlatformTenantsRead = 'platform.tenants.read';
    case PlatformTenantsImpersonate = 'platform.tenants.impersonate';
    /** Cross-tenant read of {@see \App\Models\AuditLog} in platform context. */
    case PlatformAuditView = 'platform.audit.view';
    /** Read-only list of {@see \App\Models\User} with {@see \App\Models\User::$isPlatformOperator}. */
    case PlatformOperatorsView = 'platform.operators.view';
    /** Create and update platform tenants (broker organizations). */
    case PlatformTenantsManage = 'platform.tenants.manage';
    /** Create, update, and remove platform staff accounts. */
    case PlatformOperatorsManage = 'platform.operators.manage';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $p) => $p->value, self::cases());
    }
}
