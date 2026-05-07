<?php

namespace App\Services\Compliance;

use App\Domain\Enums\AuditAction;
use App\Models\AuditLog;
use App\Models\ComplianceAlert;
use Illuminate\Support\Facades\Cache;

final class ComplianceAlertAutomationService
{
    /**
     * Dedupe expensive scans; still allows manual refresh via cache flush in tests.
     */
    private const SCAN_CACHE_SECONDS = 120;

    public function syncFromAuditSignals(bool $force = false): int
    {
        if (! $force) {
            return Cache::remember(
                'compliance_alert_automation_last_count',
                self::SCAN_CACHE_SECONDS,
                fn (): int => $this->runScan(),
            );
        }

        $count = $this->runScan();
        Cache::put('compliance_alert_automation_last_count', $count, self::SCAN_CACHE_SECONDS);

        return $count;
    }

    private function runScan(): int
    {
        $created = 0;

        $since = now()->subDay();

        $loginBursts = AuditLog::query()
            ->selectRaw('organization_id, ip_address, COUNT(*) as total')
            ->where('action', AuditAction::AuthLoginFailed->value)
            ->where('created_at', '>=', $since)
            ->whereNotNull('organization_id')
            ->groupBy('organization_id', 'ip_address')
            ->having('total', '>=', 8)
            ->get();

        foreach ($loginBursts as $row) {
            $fingerprint = 'login_fail:'.$row->organization_id.':'.$row->ip_address;
            if ($this->alertExists($fingerprint)) {
                continue;
            }

            ComplianceAlert::query()->create([
                'organization_id' => $row->organization_id,
                'fingerprint' => $fingerprint,
                'rule_code' => 'auth_login_burst',
                'severity' => ComplianceAlert::SEVERITY_HIGH,
                'status' => ComplianceAlert::STATUS_OPEN,
                'title' => 'Repeated login failures detected',
                'description' => sprintf(
                    '%d failed portal login attempts in 24h from IP %s.',
                    (int) $row->total,
                    (string) $row->ip_address,
                ),
                'metadata' => [
                    'window_hours' => 24,
                    'failure_count' => (int) $row->total,
                    'ip_address' => $row->ip_address,
                ],
            ]);
            $created++;
        }

        $otpOrgTotals = AuditLog::query()
            ->selectRaw('organization_id, COUNT(*) as total')
            ->whereIn('action', [
                AuditAction::PortalOtpFailed->value,
                AuditAction::AuthOtpFailed->value,
            ])
            ->where('created_at', '>=', $since)
            ->whereNotNull('organization_id')
            ->groupBy('organization_id')
            ->having('total', '>=', 5)
            ->get();

        foreach ($otpOrgTotals as $row) {
            $fingerprint = 'otp_fail_org:'.$row->organization_id;
            if ($this->alertExists($fingerprint)) {
                continue;
            }

            ComplianceAlert::query()->create([
                'organization_id' => $row->organization_id,
                'fingerprint' => $fingerprint,
                'rule_code' => 'otp_failure_volume',
                'severity' => ComplianceAlert::SEVERITY_MEDIUM,
                'status' => ComplianceAlert::STATUS_OPEN,
                'title' => 'Elevated OTP failure volume',
                'description' => sprintf(
                    '%d OTP verification failures recorded for this tenant in the last 24 hours.',
                    (int) $row->total,
                ),
                'metadata' => [
                    'window_hours' => 24,
                    'failure_count' => (int) $row->total,
                ],
            ]);
            $created++;
        }

        return $created;
    }

    private function alertExists(string $fingerprint): bool
    {
        return ComplianceAlert::query()
            ->where('fingerprint', $fingerprint)
            ->whereNull('deleted_at')
            ->exists();
    }
}
