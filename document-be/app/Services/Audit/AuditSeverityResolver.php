<?php

namespace App\Services\Audit;

final class AuditSeverityResolver
{
    /**
     * @return array{info: string[], warning: string[], critical: string[]}
     */
    private const GROUPS = [
        'critical' => [
            'organization.suspended',
            'platform_user.deleted',
            'recycle_bin.item_purged',
        ],
        'warning' => [
            'auth.login.failed',
            'auth.otp.failed',
            'auth.otp.throttled',
            'portal.otp_failed',
            'document.rejected',
            'document.replacement_requested',
        ],
        'info' => [],
    ];

    public static function resolve(string $action): string
    {
        if (in_array($action, self::GROUPS['critical'], true)) {
            return 'critical';
        }
        if (in_array($action, self::GROUPS['warning'], true)) {
            return 'warning';
        }

        return 'info';
    }

    /**
     * @return string[]
     */
    public static function actionsFor(string $severity): array
    {
        return self::GROUPS[$severity] ?? [];
    }
}

