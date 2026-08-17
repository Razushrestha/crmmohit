<?php

declare(strict_types=1);

namespace App\Services\Audit;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\AuditLog;
use App\Models\Document;
use App\Models\DocumentRequest;

/**
 * Structured, UX-facing audit payload (titles, subtitles, severity, deep-link hints).
 * Raw snapshots remain on the audit row — this layer never drops backend truth.
 */
final class AuditLogPresentationBuilder
{
    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    public static function forLog(AuditLog $log): array
    {
        return (new self($log))->build();
    }

    private function __construct(private readonly AuditLog $log) {}

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function build(): array
    {
        $actorKind = $this->resolveActorKind();

        try {
            $case = AuditAction::from((string) $this->log->action);
        } catch (\ValueError) {
            return $this->fallback($actorKind);
        }

        return match ($case) {
            AuditAction::DocumentApproved => $this->documentReviewPresentation(
                title: 'Document approved',
                severity: 'success',
                actorKind: $actorKind,
                verbPast: 'Approved',
                includeReason: false,
            ),
            AuditAction::DocumentRejected => $this->documentReviewPresentation(
                title: 'Document rejected',
                severity: 'critical',
                actorKind: $actorKind,
                verbPast: 'Rejected',
                includeReason: true,
            ),
            AuditAction::DocumentReplacementRequested => $this->documentReviewPresentation(
                title: 'Replacement requested',
                severity: 'warning',
                actorKind: $actorKind,
                verbPast: 'Replacement requested',
                includeReason: true,
            ),
            AuditAction::DocumentMarkedUnavailable => $this->markedUnavailable($actorKind),
            AuditAction::DocumentSubmissionRemoved => $this->submissionRemoved($actorKind),
            AuditAction::FileUploaded => $this->fileUploaded($actorKind),
            AuditAction::RequestStateChanged => $this->requestStateChanged($actorKind),
            AuditAction::RequestCreated => $this->requestCreated($actorKind),
            AuditAction::RequestUpdated => $this->requestUpdated($actorKind),
            AuditAction::RequestInvitationResent,
            AuditAction::RequestReminderSent,
            AuditAction::RequestDeleted => $this->requestComms($case, $actorKind),
            AuditAction::AuthLoginSucceeded,
            AuditAction::AuthLoginFailed,
            AuditAction::AuthLogout,
            AuditAction::AuthOtpRequested,
            AuditAction::AuthOtpVerified,
            AuditAction::AuthOtpFailed,
            AuditAction::AuthOtpThrottled => $this->authPresentation($case, $actorKind),
            AuditAction::UserCreated,
            AuditAction::UserUpdated,
            AuditAction::UserPasswordChanged => $this->userLifecycle($case, $actorKind),
            AuditAction::PlatformActingAsOrganization => $this->platformActing($actorKind),
            AuditAction::TemplateCreated,
            AuditAction::TemplateUpdated,
            AuditAction::TemplateArchived,
            AuditAction::TemplateDeleted => $this->templatePresentation($case, $actorKind),
            AuditAction::DataSubjectRequestCreated,
            AuditAction::DataSubjectRequestUpdated => $this->dataSubject($case, $actorKind),
            AuditAction::RequestRetentionApplied => $this->retentionPresentation($actorKind),
            AuditAction::DocumentMetadataExtracted,
            AuditAction::DocumentMetadataOverrideUpdated,
            AuditAction::DocumentMetadataReprocessed,
            AuditAction::DocumentFilenameTemplateUpdated => $this->metadataPresentation($case, $actorKind),
            AuditAction::OrganizationCreated,
            AuditAction::OrganizationUpdated,
            AuditAction::OrganizationSoftDeleted,
            AuditAction::OrganizationSuspended,
            AuditAction::OrganizationReactivated,
            AuditAction::OrganizationBusinessTypeSet => $this->organizationPresentation($case, $actorKind),
            AuditAction::PlatformUserCreated,
            AuditAction::PlatformUserUpdated,
            AuditAction::PlatformUserDeleted => $this->platformUserPresentation($case, $actorKind),
            AuditAction::FileDeleted => $this->fileDeletedPresentation($actorKind),
            AuditAction::PortalOtpSent,
            AuditAction::PortalOtpVerified,
            AuditAction::PortalOtpFailed,
            AuditAction::PortalConsentRecorded => $this->portalPresentation($case, $actorKind),
            AuditAction::CommentCreated,
            AuditAction::CommentDeleted => $this->commentPresentation($case, $actorKind),
            AuditAction::RecycleBinItemRestored,
            AuditAction::RecycleBinItemPurged => $this->recyclePresentation($case, $actorKind),
        };
    }

    private function resolveActorKind(): string
    {
        $t = $this->log->actor_type instanceof ActorType
            ? $this->log->actor_type
            : ActorType::tryFrom((string) ($this->log->actor_type ?? ''));

        if ($this->log->actor_user_id !== null || $t === ActorType::User) {
            return 'admin';
        }

        return match ($t) {
            ActorType::Applicant => 'applicant',
            ActorType::System, ActorType::Job, ActorType::Anonymous => 'system',
            default => 'system',
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function documentReviewPresentation(
        string $title,
        string $severity,
        string $actorKind,
        string $verbPast,
        bool $includeReason,
    ): array {
        $after = $this->arr($this->log->after_state);
        $before = $this->arr($this->log->before_state);
        $meta = $this->arr($this->log->metadata);

        $label = $this->nonEmpty($after['document_line_label'] ?? null)
            ?? $this->nonEmpty($meta['name'] ?? null)
            ?? 'Checklist item';

        $reason = $includeReason ? $this->nonEmpty($after['reject_reason'] ?? $meta['reason'] ?? null) : null;

        $who = AuditLogActorLabel::forLog($this->log);
        $baseSubtitle = $this->subtitleForActor($label, $verbPast, $who, $actorKind);
        $subtitle = $this->withClientPrefix($this->clientDescriptor($after, $meta), $baseSubtitle);

        $st = null;
        if (
            isset($before['status'], $after['status'])
            && is_scalar($before['status'])
            && is_scalar($after['status'])
            && (string) $before['status'] !== (string) $after['status']
        ) {
            $st = [
                'from' => $this->humanizeDocumentStatus((string) $before['status']),
                'to' => $this->humanizeDocumentStatus((string) $after['status']),
                'scope' => 'document',
            ];
        }

        $ru = $this->extractRequestUuid();
        $du = $this->extractDocumentUuid();

        return [
            'title' => $title,
            'subtitle' => $subtitle,
            'reason' => $reason,
            'status_transition' => $st,
            'severity' => $severity,
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($ru, $du),
        ];
    }

    private function subtitleForActor(string $label, string $verbPast, string $who, string $actorKind): string
    {
        return match ($actorKind) {
            'admin' => "{$label} · {$verbPast} by {$who}",
            'applicant' => "{$label} · {$verbPast} by applicant (client portal)",
            default => "{$label} · {$verbPast} · Automated",
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function markedUnavailable(string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $meta = $this->arr($this->log->metadata);
        $label = $this->nonEmpty($after['document_line_label'] ?? null)
            ?? $this->nonEmpty($meta['name'] ?? null)
            ?? 'Checklist item';

        $who = AuditLogActorLabel::forLog($this->log);
        $baseSubtitle = match ($actorKind) {
            'admin' => "{$label} · Updated by {$who}",
            'applicant' => "{$label} · Marked not applicable by applicant",
            default => "{$label} · Automated update",
        };
        $subtitle = $this->withClientPrefix($this->clientDescriptor($after, $meta), $baseSubtitle);

        $ru = $this->extractRequestUuid();
        $du = $this->extractDocumentUuid();

        return [
            'title' => 'Marked not applicable',
            'subtitle' => $subtitle,
            'reason' => null,
            'status_transition' => null,
            'severity' => 'warning',
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($ru, $du),
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function submissionRemoved(string $actorKind): array
    {
        $before = $this->arr($this->log->before_state);
        $after = $this->arr($this->log->after_state);
        $meta = $this->arr($this->log->metadata);

        $label = $this->nonEmpty($after['document_line_label'] ?? null)
            ?? $this->nonEmpty($meta['name'] ?? null)
            ?? 'Checklist item';

        $who = AuditLogActorLabel::forLog($this->log);
        $baseSubtitle = match ($actorKind) {
            'admin' => "{$label} · Cleared by {$who}",
            default => "{$label} · Cleared",
        };
        $subtitle = $this->withClientPrefix($this->clientDescriptor($after, $meta), $baseSubtitle);

        $st = null;
        if (
            isset($before['status'], $after['status'])
            && is_scalar($before['status'])
            && is_scalar($after['status'])
            && (string) $before['status'] !== (string) $after['status']
        ) {
            $st = [
                'from' => $this->humanizeDocumentStatus((string) $before['status']),
                'to' => $this->humanizeDocumentStatus((string) $after['status']),
                'scope' => 'document',
            ];
        }

        $ru = $this->extractRequestUuid();
        $du = $this->extractDocumentUuid();

        return [
            'title' => 'Upload cleared',
            'subtitle' => $subtitle,
            'reason' => null,
            'status_transition' => $st,
            'severity' => 'warning',
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($ru, $du),
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function fileUploaded(string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $label = $this->nonEmpty($after['document_line_label'] ?? null) ?? 'Checklist item';
        $version = isset($after['version']) ? (string) $after['version'] : null;
        $who = AuditLogActorLabel::forLog($this->log);

        $parts = [$label, 'New file version'.($version ? " (v{$version})" : '')];
        if ($actorKind === 'admin') {
            $parts[] = "by {$who}";
        } elseif ($actorKind === 'applicant') {
            $parts[] = 'by applicant';
        } else {
            $parts[] = 'Automated';
        }

        $meta = $this->arr($this->log->metadata);
        $joined = implode(' · ', array_filter($parts));
        $subtitle = $this->withClientPrefix($this->clientDescriptor($after, $meta), $joined);

        $ru = $this->extractRequestUuid();
        $du = $this->extractDocumentUuid();

        return [
            'title' => 'File uploaded',
            'subtitle' => $subtitle,
            'reason' => null,
            'status_transition' => null,
            'severity' => 'success',
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($ru, $du),
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function requestStateChanged(string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $before = $this->arr($this->log->before_state);
        $from = isset($before['state']) ? (string) $before['state'] : '?';
        $to = isset($after['state']) ? (string) $after['state'] : '?';

        $who = AuditLogActorLabel::forLog($this->log);
        $baseSubtitle = match ($actorKind) {
            'admin' => "by {$who}",
            'applicant' => 'Applicant activity',
            default => 'Automated',
        };
        $meta = $this->arr($this->log->metadata);
        $subtitle = $this->withClientPrefix($this->clientDescriptor($after, $meta), $baseSubtitle);

        $st = ($from !== '?' && $to !== '?' && $from !== $to)
            ? [
                'from' => $this->humanizeRequestState($from),
                'to' => $this->humanizeRequestState($to),
                'scope' => 'request',
            ]
            : null;

        $severity = $this->severityForRequestState((string) $to);

        $ru = $this->extractRequestUuid();

        return [
            'title' => 'Request status updated',
            'subtitle' => $subtitle,
            'reason' => null,
            'status_transition' => $st,
            'severity' => $severity,
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($ru, null),
        ];
    }

    private function severityForRequestState(string $to): string
    {
        return match ($to) {
            'completed' => 'success',
            'rejected', 'expired', 'archived' => 'critical',
            'sent', 'viewed', 'in_progress', 'awaiting_review', 'draft' => 'warning',
            default => 'info',
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function requestCreated(string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $n = isset($after['document_count']) ? (int) $after['document_count'] : null;

        $subtitleParts = [];

        $client = $this->clientDescriptor($after, []);
        if ($client !== null) {
            $subtitleParts[] = $client;
        }

        $tpl = $this->nonEmpty($after['template_name'] ?? null);
        if ($tpl !== null) {
            $subtitleParts[] = 'Template: '.$tpl;
        }

        if ($n !== null) {
            $subtitleParts[] = $n === 1 ? '1 checklist item' : "{$n} checklist items";
        }

        $who = AuditLogActorLabel::forLog($this->log);
        if ($actorKind === 'admin') {
            $subtitleParts[] = "Created by {$who}";
        }

        $ru = $this->extractRequestUuid();

        return [
            'title' => 'Request created',
            'subtitle' => $subtitleParts !== [] ? implode(' · ', $subtitleParts) : null,
            'reason' => null,
            'status_transition' => null,
            'severity' => 'success',
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($ru, null),
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function requestUpdated(string $actorKind): array
    {
        $who = AuditLogActorLabel::forLog($this->log);
        $subtitle = $actorKind === 'admin' ? "Updated by {$who}" : ($actorKind === 'applicant' ? 'Applicant update' : 'Automated');

        $ru = $this->extractRequestUuid();

        return [
            'title' => 'Request updated',
            'subtitle' => $subtitle,
            'reason' => null,
            'status_transition' => null,
            'severity' => 'info',
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($ru, null),
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function requestComms(AuditAction $case, string $actorKind): array
    {
        $meta = $this->arr($this->log->metadata);
        $who = AuditLogActorLabel::forLog($this->log);

        return match ($case) {
            AuditAction::RequestInvitationResent => [
                'title' => 'Invitation re-sent',
                'subtitle' => $actorKind === 'admin' ? "by {$who}" : 'Notification sent',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => $this->deepLink($this->extractRequestUuid(), null),
            ],
            AuditAction::RequestReminderSent => [
                'title' => 'Reminder sent',
                'subtitle' => isset($meta['channels']) && is_array($meta['channels'])
                    ? 'Channels: '.implode(', ', array_map('strval', $meta['channels']))
                    : ($actorKind === 'admin' ? "by {$who}" : 'Reminder dispatched'),
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => $this->deepLink($this->extractRequestUuid(), null),
            ],
            AuditAction::RequestDeleted => [
                'title' => 'Request deleted',
                'subtitle' => $actorKind === 'admin' ? "by {$who}" : 'Removed',
                'reason' => $this->nonEmpty($meta['reason'] ?? null),
                'status_transition' => null,
                'severity' => 'critical',
                'actor_kind' => $actorKind,
                'deep_link' => $this->deepLink($this->extractRequestUuid(), null),
            ],
            default => $this->fallback($actorKind),
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function authPresentation(AuditAction $case, string $actorKind): array
    {
        $meta = $this->arr($this->log->metadata);
        $after = $this->arr($this->log->after_state);

        return match ($case) {
            AuditAction::AuthLoginSucceeded => [
                'title' => 'Signed in',
                'subtitle' => 'Successful sign-in',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::AuthLoginFailed => [
                'title' => 'Sign-in failed',
                'subtitle' => $this->nonEmpty($meta['email'] ?? $after['email'] ?? null) !== null
                    ? 'Attempted address: '.$this->nonEmpty($meta['email'] ?? $after['email'] ?? null)
                    : 'Failed attempt',
                'reason' => $this->nonEmpty($meta['reason'] ?? $meta['error'] ?? null),
                'status_transition' => null,
                'severity' => 'critical',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::AuthLogout => [
                'title' => 'Signed out',
                'subtitle' => 'Session ended',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::AuthOtpRequested => [
                'title' => 'One-time code requested',
                'subtitle' => $this->nonEmpty($meta['channel'] ?? null) ?? 'Verification channel on file',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::AuthOtpVerified => [
                'title' => 'One-time code verified',
                'subtitle' => 'Sign-in continued',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'success',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::AuthOtpFailed => [
                'title' => 'One-time code failed',
                'subtitle' => 'Verification did not complete',
                'reason' => $this->nonEmpty($meta['reason'] ?? null),
                'status_transition' => null,
                'severity' => 'critical',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::AuthOtpThrottled => [
                'title' => 'One-time codes throttled',
                'subtitle' => 'Rate limited',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'warning',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            default => $this->fallback($actorKind),
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function userLifecycle(AuditAction $case, string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $meta = $this->arr($this->log->metadata);
        $name = $this->nonEmpty($after['name'] ?? $meta['name'] ?? $meta['email'] ?? null) ?? 'Team member';

        return match ($case) {
            AuditAction::UserCreated => [
                'title' => 'Team member created',
                'subtitle' => $name,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'success',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::UserPasswordChanged => [
                'title' => 'Password changed',
                'subtitle' => $name,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'warning',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::UserUpdated => [
                'title' => 'Team member updated',
                'subtitle' => $name,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            default => $this->fallback($actorKind),
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function platformActing(string $actorKind): array
    {
        $meta = $this->arr($this->log->metadata);
        $org = $this->nonEmpty($meta['organization_uuid'] ?? null);

        return [
            'title' => 'Platform operator view',
            'subtitle' => $org !== null ? "Organization {$org}" : 'Acting as tenant',
            'reason' => null,
            'status_transition' => null,
            'severity' => 'warning',
            'actor_kind' => $actorKind,
            'deep_link' => null,
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function templatePresentation(AuditAction $case, string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $meta = $this->arr($this->log->metadata);
        $name = $this->nonEmpty($after['name'] ?? $meta['name'] ?? null) ?? 'Template';

        $title = match ($case) {
            AuditAction::TemplateCreated => 'Template created',
            AuditAction::TemplateUpdated => 'Template updated',
            AuditAction::TemplateArchived => 'Template archived',
            AuditAction::TemplateDeleted => 'Template deleted',
            default => 'Template changed',
        };

        return [
            'title' => $title,
            'subtitle' => '"'.$name.'"',
            'reason' => null,
            'status_transition' => null,
            'severity' => str_contains($title, 'deleted') || str_contains($title, 'archived') ? 'warning' : 'info',
            'actor_kind' => $actorKind,
            'deep_link' => null,
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function dataSubject(AuditAction $case, string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $meta = $this->arr($this->log->metadata);
        $subject = $this->nonEmpty($after['subject_email'] ?? $meta['subject_email'] ?? null) ?? 'Subject on file';

        return match ($case) {
            AuditAction::DataSubjectRequestCreated => [
                'title' => 'Data-rights request opened',
                'subtitle' => $subject,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::DataSubjectRequestUpdated => [
                'title' => 'Data-rights request updated',
                'subtitle' => $subject,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'warning',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            default => $this->fallback($actorKind),
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function retentionPresentation(string $actorKind): array
    {
        $meta = $this->arr($this->log->metadata);
        $before = $this->arr($this->log->before_state);

        $profile = $this->nonEmpty($meta['retention_profile'] ?? null) ?? 'default';
        $days = isset($meta['retention_days']) ? (string) $meta['retention_days'] : '';
        $state = isset($before['state']) ? (string) $before['state'] : 'terminal';

        return [
            'title' => 'Retention applied',
            'subtitle' => "Profile {$profile}".($days !== '' ? " · {$days} days" : '')." · prior state {$state}",
            'reason' => null,
            'status_transition' => null,
            'severity' => 'info',
            'actor_kind' => 'system',
            'deep_link' => $this->deepLink($this->extractRequestUuid(), null),
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function metadataPresentation(AuditAction $case, string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);

        return match ($case) {
            AuditAction::DocumentMetadataExtracted => [
                'title' => 'Metadata extracted',
                'subtitle' => $this->nonEmpty($after['document_type'] ?? null) ?? 'Automatic classification',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => 'system',
                'deep_link' => $this->deepLink($this->extractRequestUuid(), $this->extractDocumentUuid()),
            ],
            AuditAction::DocumentMetadataOverrideUpdated => [
                'title' => 'Metadata overridden',
                'subtitle' => $actorKind === 'admin' ? 'Staff update' : 'Updated',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'warning',
                'actor_kind' => $actorKind,
                'deep_link' => $this->deepLink($this->extractRequestUuid(), $this->extractDocumentUuid()),
            ],
            AuditAction::DocumentMetadataReprocessed => [
                'title' => 'Metadata reprocessed',
                'subtitle' => 'Extraction re-run',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => $this->deepLink($this->extractRequestUuid(), $this->extractDocumentUuid()),
            ],
            AuditAction::DocumentFilenameTemplateUpdated => [
                'title' => 'Filename pattern updated',
                'subtitle' => 'Organization setting',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            default => $this->fallback($actorKind),
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function organizationPresentation(AuditAction $case, string $actorKind): array
    {
        $title = match ($case) {
            AuditAction::OrganizationCreated => 'Organization created',
            AuditAction::OrganizationUpdated => 'Organization updated',
            AuditAction::OrganizationSoftDeleted => 'Organization archived',
            AuditAction::OrganizationSuspended => 'Organization suspended',
            AuditAction::OrganizationReactivated => 'Organization reactivated',
            AuditAction::OrganizationBusinessTypeSet => 'Industry set',
            default => 'Organization changed',
        };

        $severity = match ($case) {
            AuditAction::OrganizationSuspended, AuditAction::OrganizationSoftDeleted => 'critical',
            AuditAction::OrganizationReactivated, AuditAction::OrganizationCreated => 'success',
            default => 'info',
        };

        return [
            'title' => $title,
            'subtitle' => null,
            'reason' => null,
            'status_transition' => null,
            'severity' => $severity,
            'actor_kind' => $actorKind,
            'deep_link' => null,
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function platformUserPresentation(AuditAction $case, string $actorKind): array
    {
        $meta = $this->arr($this->log->metadata);
        $after = $this->arr($this->log->after_state);
        $name = $this->nonEmpty($meta['name'] ?? $after['name'] ?? null) ?? 'Operator';

        return match ($case) {
            AuditAction::PlatformUserCreated => [
                'title' => 'Platform operator created',
                'subtitle' => $name,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'warning',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::PlatformUserUpdated => [
                'title' => 'Platform operator updated',
                'subtitle' => $name,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::PlatformUserDeleted => [
                'title' => 'Platform operator removed',
                'subtitle' => $name,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'critical',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            default => $this->fallback($actorKind),
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function fileDeletedPresentation(string $actorKind): array
    {
        $meta = $this->arr($this->log->metadata);

        return [
            'title' => 'File record deleted',
            'subtitle' => $this->nonEmpty($meta['filename'] ?? null),
            'reason' => null,
            'status_transition' => null,
            'severity' => 'warning',
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($this->extractRequestUuid(), $this->extractDocumentUuid()),
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function portalPresentation(AuditAction $case, string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $meta = $this->arr($this->log->metadata);
        $ru = $this->nonEmpty($meta['request_uuid'] ?? null) ?? $this->extractRequestUuid();

        return match ($case) {
            AuditAction::PortalOtpSent => [
                'title' => 'Portal verification sent',
                'subtitle' => 'Code sent via '.($this->nonEmpty($after['channel'] ?? null) ?? 'channel on file'),
                'reason' => null,
                'status_transition' => null,
                'severity' => 'info',
                'actor_kind' => 'applicant',
                'deep_link' => $this->deepLink($ru, null),
            ],
            AuditAction::PortalOtpVerified => [
                'title' => 'Portal identity verified',
                'subtitle' => 'Channel: '.($this->nonEmpty($after['portal_verified_channel'] ?? null) ?? 'on file'),
                'reason' => null,
                'status_transition' => null,
                'severity' => 'success',
                'actor_kind' => 'applicant',
                'deep_link' => $this->deepLink($ru, null),
            ],
            AuditAction::PortalOtpFailed => [
                'title' => 'Portal verification failed',
                'subtitle' => isset($meta['stage']) ? 'Stage: '.(string) $meta['stage'] : 'Portal step',
                'reason' => $this->nonEmpty($meta['error'] ?? null),
                'status_transition' => null,
                'severity' => 'critical',
                'actor_kind' => 'applicant',
                'deep_link' => $this->deepLink($ru, null),
            ],
            AuditAction::PortalConsentRecorded => [
                'title' => 'Terms accepted',
                'subtitle' => 'Applicant accepted privacy & terms',
                'reason' => null,
                'status_transition' => null,
                'severity' => 'success',
                'actor_kind' => 'applicant',
                'deep_link' => $this->deepLink($ru, null),
            ],
            default => $this->fallback($actorKind),
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function commentPresentation(AuditAction $case, string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $meta = $this->arr($this->log->metadata);
        $ru = $this->nonEmpty($after['request_uuid'] ?? null);

        if ($case === AuditAction::CommentDeleted) {
            return [
                'title' => 'Comment deleted',
                'subtitle' => $actorKind === 'admin' ? 'Staff action' : null,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'warning',
                'actor_kind' => $actorKind,
                'deep_link' => $this->deepLink($ru, null),
            ];
        }

        $docHint = isset($after['document_id']) && is_numeric($after['document_id'])
            ? 'Checklist thread'
            : 'Request thread';

        $who = AuditLogActorLabel::forLog($this->log);
        $subtitle = "{$docHint} · ".($actorKind === 'admin' ? $who : 'Applicant message');

        return [
            'title' => isset($after['kind']) && (string) $after['kind'] === 'portal'
                ? 'Message to applicant'
                : 'Comment added',
            'subtitle' => $subtitle,
            'reason' => null,
            'status_transition' => null,
            'severity' => 'info',
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink(
                $ru,
                $this->extractDocumentUuid(),
            ),
        ];
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function recyclePresentation(AuditAction $case, string $actorKind): array
    {
        $after = $this->arr($this->log->after_state);
        $meta = $this->arr($this->log->metadata);
        $name = $this->nonEmpty($after['name'] ?? $meta['name'] ?? null) ?? 'Item';

        return match ($case) {
            AuditAction::RecycleBinItemRestored => [
                'title' => 'Recycle bin restored',
                'subtitle' => $name,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'success',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            AuditAction::RecycleBinItemPurged => [
                'title' => 'Recycle bin purged',
                'subtitle' => $name,
                'reason' => null,
                'status_transition' => null,
                'severity' => 'critical',
                'actor_kind' => $actorKind,
                'deep_link' => null,
            ],
            default => $this->fallback($actorKind),
        };
    }

    /**
     * @return array{
     *     title: string,
     *     subtitle: string|null,
     *     reason: string|null,
     *     status_transition: array{from: string, to: string, scope: string}|null,
     *     severity: string,
     *     actor_kind: string,
     *     deep_link: array{request_uuid: string, document_uuid: string|null}|null
     * }
     */
    private function fallback(string $actorKind): array
    {
        return [
            'title' => 'Activity recorded',
            'subtitle' => str_replace('.', ' · ', (string) $this->log->action),
            'reason' => null,
            'status_transition' => null,
            'severity' => 'info',
            'actor_kind' => $actorKind,
            'deep_link' => $this->deepLink($this->extractRequestUuid(), $this->extractDocumentUuid()),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function arr(mixed $v): array
    {
        return is_array($v) ? $v : [];
    }

    private function nonEmpty(mixed $v): ?string
    {
        if ($v === null) {
            return null;
        }
        $s = trim((string) $v);

        return $s === '' ? null : $s;
    }

    /**
     * Human-readable client identity for subtitles (name, email, or both).
     *
     * @param  array<string, mixed>  $after
     * @param  array<string, mixed>  $meta
     */
    private function clientDescriptor(array $after, array $meta): ?string
    {
        $name = $this->nonEmpty($after['primary_applicant_name'] ?? $meta['primary_applicant_name'] ?? null);
        $email = $this->nonEmpty($after['primary_applicant_email'] ?? $meta['primary_applicant_email'] ?? $after['applicant_email'] ?? null);

        if ($name !== null && $email !== null && strcasecmp($name, $email) !== 0) {
            return "{$name} ({$email})";
        }

        return $name ?? $email;
    }

    private function withClientPrefix(?string $client, string $rest): string
    {
        $rest = trim($rest);
        if ($client === null || trim($client) === '') {
            return $rest;
        }

        return 'Client '.trim($client).' · '.$rest;
    }

    private function extractRequestUuid(): ?string
    {
        $after = $this->arr($this->log->after_state);
        $before = $this->arr($this->log->before_state);
        $meta = $this->arr($this->log->metadata);

        foreach ([
            $after['request_uuid'] ?? null,
            $meta['request_uuid'] ?? null,
            $before['request_uuid'] ?? null,
        ] as $candidate) {
            $s = $this->nonEmpty($candidate);

            if ($s !== null && strlen($s) === 36) {
                return $s;
            }
        }

        $et = (string) ($this->log->entity_type ?? '');
        $ei = (string) ($this->log->entity_id ?? '');
        if ($ei !== '' && strlen($ei) === 36 && (str_contains($et, 'DocumentRequest') || $et === 'request')) {
            return $ei;
        }

        return null;
    }

    private function extractDocumentUuid(): ?string
    {
        $after = $this->arr($this->log->after_state);
        $before = $this->arr($this->log->before_state);
        $meta = $this->arr($this->log->metadata);

        foreach ([
            $after['document_uuid'] ?? null,
            $meta['document_uuid'] ?? null,
            $before['document_uuid'] ?? null,
        ] as $candidate) {
            $s = $this->nonEmpty($candidate);

            if ($s !== null && strlen($s) === 36) {
                return $s;
            }
        }

        return null;
    }

    /**
     * @return array{request_uuid: string, document_uuid: string|null}|null
     */
    private function deepLink(?string $requestUuid, ?string $documentUuid): ?array
    {
        if ($requestUuid === null || $requestUuid === '') {
            return null;
        }

        return [
            'request_uuid' => $requestUuid,
            'document_uuid' => ($documentUuid !== null && $documentUuid !== '') ? $documentUuid : null,
        ];
    }

    private function humanizeDocumentStatus(string $raw): string
    {
        return match ($raw) {
            'requested' => 'Requested',
            'submitted' => 'Submitted',
            'approved' => 'Approved',
            'rejected' => 'Rejected',
            'not_applicable' => 'Not applicable',
            default => str_replace('_', ' ', ucfirst($raw)),
        };
    }

    private function humanizeRequestState(string $raw): string
    {
        return match ($raw) {
            'draft' => 'Draft',
            'sent' => 'Sent',
            'viewed' => 'Viewed',
            'in_progress' => 'In progress',
            'awaiting_review' => 'Awaiting review',
            'completed' => 'Completed',
            'rejected' => 'Rejected',
            'expired' => 'Expired',
            'archived' => 'Archived',
            default => str_replace('_', ' ', ucfirst($raw)),
        };
    }
}
