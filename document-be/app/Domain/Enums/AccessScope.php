<?php

namespace App\Domain\Enums;

/**
 * How tenant (organization) data must be filtered for the current request.
 *
 * - {@see self::Scoping} — only rows for one organization (or none if denied).
 * - {@see self::PlatformUnrestricted} — platform operators: no org filter (cross-tenant reads on scoped models only where explicitly used).
 * - {@see self::Denied} — no tenant data (fail closed); used when the user is not in a valid tenant context.
 */
enum AccessScope: string
{
    case Scoping = 'scoping';
    case PlatformUnrestricted = 'platform';
    case Denied = 'denied';
}
