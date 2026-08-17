<?php

namespace App\Domain\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Broker = 'broker';
    case Operations = 'operations';
    /**
     * Global (cross-tenant) platform operator; use with {@see User::$isPlatformOperator}.
     * Read + impersonation — typically L2 support.
     */
    case SystemOperator = 'system_operator';
    /**
     * Read-only access to platform tenant APIs and admin console.
     * Use for billing, success, or exec dashboards without impersonation.
     */
    case PlatformViewer = 'platform_viewer';
    /**
     * Read tenant directory, global audit stream, and platform staff list.
     * No impersonation — compliance / security review.
     */
    case PlatformAuditor = 'platform_auditor';
    case PrimaryApplicant = 'primary_applicant';
    case SecondaryApplicant = 'secondary_applicant';

    public static function internal(): array
    {
        return [
            self::Admin,
            self::Broker,
            self::Operations,
            self::SystemOperator,
            self::PlatformViewer,
            self::PlatformAuditor,
        ];
    }

    public static function external(): array
    {
        return [self::PrimaryApplicant, self::SecondaryApplicant];
    }

    public function isInternal(): bool
    {
        return in_array($this, self::internal(), true);
    }

    public function isExternal(): bool
    {
        return in_array($this, self::external(), true);
    }
}
