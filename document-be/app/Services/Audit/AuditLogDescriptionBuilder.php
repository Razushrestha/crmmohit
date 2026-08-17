<?php

namespace App\Services\Audit;

use App\Domain\Enums\AuditAction;
use App\Models\AuditLog;
use App\Models\Document;
use App\Models\DocumentFile;
use App\Models\DocumentRequest;
use App\Models\Template;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * Turns structured audit log rows into a single, readable sentence
 * (who/what/happened) for compliance and support screens.
 */
final class AuditLogDescriptionBuilder
{
    public function __construct(private readonly AuditLog $log) {}

    public static function render(AuditLog $log): string
    {
        $builder = new self($log);

        return $builder->line();
    }

    private function line(): string
    {
        $action = $this->log->action;

        if ($action === AuditAction::RequestStateChanged->value) {
            return $this->forRequestStateChanged();
        }

        if ($action === AuditAction::FileUploaded->value) {
            return $this->forFileUploaded();
        }

        try {
            $case = AuditAction::from($action);
        } catch (\ValueError) {
            return $this->fallback('Recorded activity for '.$this->entityNoun(), $this->ref());
        }

        $after = is_array($this->log->after_state) ? $this->log->after_state : [];
        $before = is_array($this->log->before_state) ? $this->log->before_state : [];
        $meta = is_array($this->log->metadata) ? $this->log->metadata : [];

        return match ($case) {
            AuditAction::AuthLoginSucceeded,
            AuditAction::AuthLoginFailed,
            AuditAction::AuthLogout,
            AuditAction::AuthOtpRequested,
            AuditAction::AuthOtpVerified,
            AuditAction::AuthOtpFailed,
            AuditAction::AuthOtpThrottled => $this->forAuth($case, $after, $meta, $before),

            AuditAction::UserCreated,
            AuditAction::UserUpdated,
            AuditAction::UserPasswordChanged => $this->forUserLifecycle($case, $after, $before, $meta),

            AuditAction::PlatformActingAsOrganization => 'Operator opened this organization in the admin console. '.$this->ref(),

            AuditAction::TemplateCreated,
            AuditAction::TemplateUpdated,
            AuditAction::TemplateArchived,
            AuditAction::TemplateDeleted => $this->forTemplate($case, $after, $meta),

            AuditAction::RequestCreated => $this->forRequestCreated($after, $before),
            AuditAction::RequestUpdated => $this->forRequestUpdated($after, $before, $meta),

            AuditAction::RequestInvitationResent,
            AuditAction::RequestReminderSent,
            AuditAction::RequestDeleted => $this->forRequestComms($case, $after, $meta, $before),

            AuditAction::DataSubjectRequestCreated,
            AuditAction::DataSubjectRequestUpdated => $this->forDataSubjectRequest($case, $after, $meta, $before),

            AuditAction::RequestRetentionApplied => $this->forRequestRetention($after, $meta, $before),

            AuditAction::DocumentApproved,
            AuditAction::DocumentRejected,
            AuditAction::DocumentReplacementRequested,
            AuditAction::DocumentMarkedUnavailable,
            AuditAction::DocumentSubmissionRemoved => $this->forDocumentReview($case, $after, $before, $meta),

            AuditAction::OrganizationCreated,
            AuditAction::OrganizationUpdated,
            AuditAction::OrganizationSoftDeleted,
            AuditAction::OrganizationSuspended,
            AuditAction::OrganizationReactivated,
            AuditAction::OrganizationBusinessTypeSet => $this->forOrganization($case, $after, $before, $meta),

            AuditAction::PlatformUserCreated,
            AuditAction::PlatformUserUpdated,
            AuditAction::PlatformUserDeleted => $this->forPlatformUser($case, $after, $meta, $before),

            AuditAction::FileDeleted => $this->forFileDeleted($after, $meta),

            AuditAction::DocumentMetadataExtracted,
            AuditAction::DocumentMetadataOverrideUpdated,
            AuditAction::DocumentMetadataReprocessed,
            AuditAction::DocumentFilenameTemplateUpdated => $this->forMetadata($case, $after, $meta, $before),

            AuditAction::PortalOtpSent,
            AuditAction::PortalOtpVerified,
            AuditAction::PortalOtpFailed,
            AuditAction::PortalConsentRecorded => $this->forPortal($case, $after, $before, $meta),

            AuditAction::CommentCreated,
            AuditAction::CommentDeleted => $this->forComment($case, $after, $meta, $before),

            AuditAction::RecycleBinItemRestored,
            AuditAction::RecycleBinItemPurged => $this->forRecycle($case, $after, $meta),

            default => $this->fallback("Recorded {$case->value}", $this->ref()),
        };
    }

    private function forAuth(AuditAction $action, array $after, array $metadata, array $before): string
    {
        $ip = (string) ($this->log->ip_address ?? '');
        $ipBits = $ip !== '' ? " (from IP {$ip})" : '';
        $email = $this->str($metadata['email'] ?? $after['email'] ?? null);
        $reason = $this->str($metadata['reason'] ?? $metadata['error'] ?? null);

        return match ($action) {
            AuditAction::AuthLoginSucceeded => 'Signed in successfully'.$ipBits.'.',
            AuditAction::AuthLoginFailed => 'A sign-in attempt failed'
                .($email ? " (address {$email})" : '')
                .$ipBits
                .($reason ? " — {$reason}." : '.'),
            AuditAction::AuthLogout => 'Signed out'.$ipBits.'.',
            AuditAction::AuthOtpRequested => (function () use ($metadata): string {
                $ch = trim((string) ($metadata['channel'] ?? ''));
                if ($ch !== '') {
                    return "Requested a one-time login code via {$ch}.";
                }

                return 'Requested a one-time login code.';
            })(),
            AuditAction::AuthOtpVerified => 'Verified a one-time login code.',
            AuditAction::AuthOtpFailed => 'Failed to verify a one-time code'
                .($this->str($metadata['reason'] ?? null) ? ' ('.Str::limit($metadata['reason'] ?? '', 100).')' : '')
                .'.',
            AuditAction::AuthOtpThrottled => 'One-time code requests were temporarily blocked (rate limit).',
            default => (string) $this->log->action,
        };
    }

    private function forUserLifecycle(AuditAction $action, array $after, array $before, array $metadata): string
    {
        $name = (string) ($after['name'] ?? $metadata['name'] ?? $metadata['email'] ?? 'a team member');
        $diffs = $this->listDiffs($before, $after);

        return match ($action) {
            AuditAction::UserCreated => "Created a team user account ({$name}).",
            AuditAction::UserPasswordChanged => "Changed password for {$name}.",
            AuditAction::UserUpdated => "Updated a team user ({$name})"
                .($diffs !== '' ? " — field changes: {$diffs}." : '.'),
            default => (string) $this->log->action,
        };
    }

    private function forTemplate(AuditAction $action, array $after, array $metadata): string
    {
        $n = (string) ($after['name'] ?? $metadata['name'] ?? 'template #'.$this->intRef());

        return match ($action) {
            AuditAction::TemplateCreated => "Created the checklist template \"{$n}\".",
            AuditAction::TemplateUpdated => "Updated the checklist template \"{$n}\".",
            AuditAction::TemplateArchived => "Archived the checklist template \"{$n}\".",
            AuditAction::TemplateDeleted => "Deleted the checklist template \"{$n}\".",
            default => (string) $this->log->action,
        };
    }

    private function forRequestCreated(array $after, array $before): string
    {
        $n = (int) ($after['document_count'] ?? 0);
        $email = (string) ($after['applicant_email'] ?? '');
        $applicant = $email !== '' ? "the applicant at {$email}" : 'a new applicant';
        $items = " with {$n} document line item".($n === 1 ? '' : 's');
        $due = isset($after['due_at']) && $after['due_at'] ? ' — due: '.$after['due_at'] : '';

        return "Created a new document request for {$applicant}{$items}{$due}.";
    }

    private function forRequestUpdated(array $after, array $before, array $metadata): string
    {
        $d = $this->listDiffs($before, $after);

        return 'Updated a document request. '.$this->ref()
            .($d !== '' ? " Changes: {$d}." : '');
    }

    private function forRequestComms(
        AuditAction $action,
        array $after,
        array $metadata,
        array $before,
    ): string {
        return match ($action) {
            AuditAction::RequestInvitationResent => 'Re-sent the document request invitation to the primary applicant at '
                .(string) ($metadata['primary_applicant_email'] ?? 'their email on file')
                .'. (Request was '.(string) ($metadata['request_state'] ?? 'active').' at time of re-send.)',

            AuditAction::RequestReminderSent => 'Sent a reminder to upload outstanding documents, via: '
                .$this->channelList($metadata['channels'] ?? $after['channels'] ?? [])
                .'. Request '.$this->ref().'.',

            AuditAction::RequestDeleted => 'Deleted a document request '.$this->ref().'.'.$this->maybeReason($metadata),
            default => (string) $this->log->action,
        };
    }

    /**
     * @param  list<mixed>  $channels
     */
    private function channelList(mixed $channels): string
    {
        if (! is_array($channels) || $channels === []) {
            return 'a notification channel';
        }
        $labels = array_map(static function ($c): string {
            $c = (string) $c;

            return $c === 'email' ? 'email' : ($c === 'sms' ? 'SMS' : $c);
        }, $channels);

        return Str::of(implode(' and ', $labels))->__toString();
    }

    private function forRequestStateChanged(): string
    {
        $after = is_array($this->log->after_state) ? $this->log->after_state : [];
        $before = is_array($this->log->before_state) ? $this->log->before_state : [];
        $metadata = is_array($this->log->metadata) ? $this->log->metadata : [];

        $a = (string) ($after['state'] ?? '?');
        $b = (string) ($before['state'] ?? '?');
        $transition = (string) ($metadata['transition'] ?? '');
        $tLabel = $transition !== '' ? ' ('.class_basename($transition).')' : '';

        $entity = $this->morphNoun();
        if ($a !== '?' && $b !== '?' && $a !== $b) {
            return "Changed the {$entity} from \"{$b}\" to \"{$a}\"{$tLabel}.".$this->refSentence();
        }

        return "Updated the {$entity} status{$tLabel}.".$this->refSentence();
    }

    private function forFileUploaded(): string
    {
        $after = is_array($this->log->after_state) ? $this->log->after_state : [];
        $doc = (int) ($after['document_id'] ?? 0);
        $v = (int) ($after['version'] ?? 0);
        $size = (int) ($after['size_bytes'] ?? 0);
        $mime = (string) ($after['mime_type'] ?? '');
        $mb = $size > 0 ? ' ('.$this->bytesToMb($size).' MB'.($mime !== '' ? ", {$mime}" : '').')' : '';

        return "Uploaded a new file version (version {$v}) to document #{$doc}{$mb}."
            .$this->refSentence();
    }

    private function forFileDeleted(array $after, array $metadata): string
    {
        return 'Deleted a file record. '.$this->ref()
            .($this->str($metadata['filename'] ?? null) ? ' File name: '.$metadata['filename'].'.' : '');
    }

    private function forDocumentReview(AuditAction $action, array $after, array $before, array $metadata): string
    {
        if ($action === AuditAction::DocumentSubmissionRemoved) {
            $n = (string) ($metadata['name'] ?? 'a checklist item');

            return "Removed uploaded files for {$n}; the item was reset to requested.";
        }

        if ($action === AuditAction::DocumentMarkedUnavailable) {
            $r = (string) ($after['request_uuid'] ?? $metadata['request_uuid'] ?? '');
            $d = (string) ($after['document_uuid'] ?? '');

            return "The applicant marked a requested line item as not available (not applicable) in the secure upload portal."
                .($r !== '' ? " Request UUID: {$r}." : '')
                .($d !== '' ? " Line item: {$d}." : " Document #".$this->intRef().'.');
        }

        $n = (string) ($metadata['name'] ?? 'document line item #'.$this->intRef());
        $reason = (string) ($after['reject_reason'] ?? $metadata['reason'] ?? '');

        $verb = match ($action) {
            AuditAction::DocumentApproved => 'approved',
            AuditAction::DocumentRejected => 'rejected',
            AuditAction::DocumentReplacementRequested => 'requested a replacement for',
            default => 'changed',
        };

        $h = "The reviewer {$verb} {$n}.";
        if (in_array($action, [AuditAction::DocumentRejected, AuditAction::DocumentReplacementRequested], true)
            && $reason !== '') {
            $h .= ' Reason: '.Str::limit($reason, 240);
            if (strlen($reason) > 240) {
                $h .= '…';
            }
        }
        if ($this->listDiffs($before, $after) !== '' && $action === AuditAction::DocumentRejected) {
            $h .= ' (Status: '.$this->str($before['status'] ?? '?').' → '.$this->str($after['status'] ?? '?').')';
        }

        return $h;
    }

    private function forMetadata(AuditAction $action, array $after, array $metadata, array $before): string
    {
        return match ($action) {
            AuditAction::DocumentMetadataExtracted => "Automatically extracted document metadata: type “"
                .(string) ($after['document_type'] ?? 'unknown')
                ."”, confidence "
                .(is_numeric($after['overall_confidence'] ?? null) ? (string) $after['overall_confidence'] : 'n/a')
                ." for file/extraction #".$this->intRef().'.',
            AuditAction::DocumentMetadataOverrideUpdated => 'Manually overrode extracted metadata for a document. '.$this->ref(),
            AuditAction::DocumentMetadataReprocessed => 'Re-ran metadata extraction for a document. '.$this->ref(),
            AuditAction::DocumentFilenameTemplateUpdated => 'Updated the filename pattern template for the organization. '.$this->ref(),
            default => (string) $this->log->action,
        };
    }

    private function forOrganization(AuditAction $action, array $after, array $before, array $metadata): string
    {
        return match ($action) {
            AuditAction::OrganizationCreated => 'Created a new organization tenant. '.$this->ref(),
            AuditAction::OrganizationUpdated => 'Updated an organization. '.$this->ref(),
            AuditAction::OrganizationSoftDeleted => 'Archived/soft-deleted an organization. '.$this->ref(),
            AuditAction::OrganizationSuspended => 'Suspended an organization. '.$this->ref(),
            AuditAction::OrganizationReactivated => 'Reactivated an organization. '.$this->ref(),
            AuditAction::OrganizationBusinessTypeSet => 'Set the organization’s industry/vertical. '.$this->ref(),
            default => (string) $this->log->action,
        };
    }

    private function forPlatformUser(
        AuditAction $action,
        array $after,
        array $metadata,
        array $before,
    ): string {
        $n = (string) ($metadata['name'] ?? $after['name'] ?? 'a platform user');

        return match ($action) {
            AuditAction::PlatformUserCreated => "Created a platform operator: {$n}.",
            AuditAction::PlatformUserUpdated => "Updated a platform operator: {$n}.",
            AuditAction::PlatformUserDeleted => "Deactivated/removed a platform operator: {$n}.",
            default => (string) $this->log->action,
        };
    }

    private function forPortal(
        AuditAction $action,
        array $after,
        array $before,
        array $metadata,
    ): string {
        $req = $this->str($metadata['request_uuid'] ?? null);

        return match ($action) {
            AuditAction::PortalOtpSent => 'The applicant started the secure portal: a verification code was sent via "'
                .(string) ($after['channel'] ?? 'a channel')
                .'".'
                .($req ? " Request UUID: {$req}." : ' '.$this->ref()),

            AuditAction::PortalOtpVerified => 'The applicant successfully verified their identity in the client portal. '
                .($req ? "Request UUID: {$req}. " : $this->ref().' ')
                .'Channel recorded: '.(string) ($after['portal_verified_channel'] ?? 'on file').'.',

            AuditAction::PortalOtpFailed => 'A portal verification step failed'
                .($this->str($metadata['error'] ?? null) ? ' ('.Str::limit($metadata['error'] ?? '', 100).')' : '')
                ." — stage: ".(string) ($metadata['stage'] ?? 'unknown').'.'
                .($req ? " Request UUID: {$req}." : ' '.$this->ref()),

            AuditAction::PortalConsentRecorded => 'The applicant accepted the privacy and terms in the client portal, enabling document uploads. '
                .($req ? "Request UUID: {$req}." : ' '.$this->ref()),

            default => (string) $this->log->action,
        };
    }

    private function forComment(
        AuditAction $action,
        array $after,
        array $metadata,
        array $before,
    ): string {
        $reqId = (int) ($after['request_id'] ?? 0);
        $docId = $after['document_id'] ?? null;
        $scope = $reqId > 0
            ? "on document request #{$reqId}"
            .(is_numeric($docId) ? " (line item #{$docId})" : ' (thread-level note)')
            : 'on a request';
        $excerpt = $this->str($after['body_excerpt'] ?? $metadata['body_excerpt'] ?? null);
        $excerptText = $excerpt ? ' Comment: "'.Str::limit($excerpt, 180, '…').'"' : '';

        return match ($action) {
            AuditAction::CommentCreated => 'Added a staff comment '.$scope.$this->mentionNote($metadata).'.'.$excerptText,
            AuditAction::CommentDeleted => 'Deleted a comment. '.$this->ref(),
            default => (string) $this->log->action,
        };
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    private function mentionNote(array $metadata): string
    {
        $m = $metadata['mentions'] ?? null;
        if (is_array($m) && $m !== []) {
            $n = count($m);

            return " ({$n} @mention".($n === 1 ? '' : 's').' inside)';
        }

        return '';
    }

    private function forRecycle(AuditAction $action, array $after, array $metadata): string
    {
        $name = (string) ($after["name"] ?? $metadata["name"] ?? "an item");

        return match ($action) {
            AuditAction::RecycleBinItemRestored => 'Restored a deleted item from the recycle bin: '.$name.'. '.$this->ref(),
            AuditAction::RecycleBinItemPurged => 'Permanently purged a recycle-bin item (no longer recoverable): '.$name.'. '.$this->ref(),
            default => (string) $this->log->action,
        };
    }

    private function forDataSubjectRequest(
        AuditAction $action,
        array $after,
        array $metadata,
        array $before,
    ): string {
        $requestType = (string) ($after['request_type'] ?? $metadata['request_type'] ?? 'request');
        $subjectEmail = (string) ($after['subject_email'] ?? $metadata['subject_email'] ?? 'subject on file');
        $status = (string) ($after['status'] ?? $metadata['status'] ?? '');

        if ($action === AuditAction::DataSubjectRequestCreated) {
            return "Opened a {$requestType} data-rights request for {$subjectEmail}. ".$this->ref();
        }

        $summary = "Updated a data-rights request ({$requestType}) for {$subjectEmail}.";
        if ($status !== '') {
            $summary .= " Status is now {$status}.";
        }
        $diffs = $this->listDiffs($before, $after);
        if ($diffs !== '') {
            $summary .= " Changes: {$diffs}.";
        }

        return $summary.' '.$this->ref();
    }

    private function forRequestRetention(array $after, array $metadata, array $before): string
    {
        $profile = (string) ($metadata['retention_profile'] ?? 'default');
        $days = (int) ($metadata['retention_days'] ?? 0);
        $state = (string) ($before['state'] ?? 'terminal');
        $id = (string) ($before['request_uuid'] ?? $after['request_uuid'] ?? '');
        $ref = $id !== '' ? " Request UUID: {$id}." : ' '.$this->ref();

        return "Automated retention archived a {$state} request using profile {$profile}"
            .($days > 0 ? " ({$days} days)." : '.')
            .$ref;
    }

    private function listDiffs(array $before, array $after): string
    {
        if ($before === [] || $after === []) {
            return '';
        }
        $out = [];
        $keys = array_values(array_unique(array_merge(array_keys($before), array_keys($after))));

        foreach ($keys as $k) {
            if (! array_key_exists($k, $before) || ! array_key_exists($k, $after)) {
                continue;
            }
            $a = is_scalar($before[$k] ?? null) || $before[$k] === null ? (string) json_encode($before[$k]) : '…';
            $b = is_scalar($after[$k] ?? null) || $after[$k] === null ? (string) json_encode($after[$k]) : '…';
            if ($a !== $b) {
                $out[] = $k.': '.$a.' → '.$b;
            }
        }
        if ($out === []) {
            return '';
        }
        if (count($out) > 3) {
            return implode(', ', array_slice($out, 0, 3)).' (and more)';
        }

        return implode(', ', $out);
    }

    private function intRef(): int
    {
        if ($this->log->entity_id === null || $this->log->entity_id === '') {
            return 0;
        }
        if (is_numeric($this->log->entity_id)) {
            return (int) $this->log->entity_id;
        }

        return 0;
    }

    private function str(?string $v): ?string
    {
        $v = trim((string) $v);

        return $v === '' ? null : $v;
    }

    private function maybeReason(array $metadata): string
    {
        $r = (string) ($metadata['reason'] ?? '');

        return $r !== '' ? " Reason: {$r}." : '';
    }

    private function ref(): string
    {
        $e = (string) ($this->log->entity_type ?? '');
        $i = (string) ($this->log->entity_id ?? '');
        if ($e === '' && $i === '') {
            return '';
        }
        if ($e !== '' && str_contains($e, 'request') && (strlen($i) === 36)) {
            return "Request UUID: {$i}.";
        }
        if ($e !== '' && $i !== '') {
            $short = class_basename($e);

            return "{$short} reference: {$i}.";
        }

        return "Reference: {$i}.";
    }

    private function refSentence(): string
    {
        $r = trim($this->ref());

        return $r === '' ? '' : ' '.$r;
    }

    private function bytesToMb(int $bytes): string
    {
        return number_format($bytes / 1_000_000, 2, '.', '');
    }

    private function entityNoun(): string
    {
        return $this->morphNoun();
    }

    private function morphNoun(): string
    {
        $e = (string) ($this->log->entity_type ?? '');
        if ($e === '') {
            return 'resource';
        }
        if ($e === (string) DocumentRequest::class
            || $e === 'App\\Models\\DocumentRequest'
            || $e === 'request'
            || (str_contains($e, 'DocumentRequest') && ! str_contains($e, 'DocumentFile'))) {
            return 'document request';
        }
        if ($e === (string) Document::class) {
            return 'document line item';
        }
        if ($e === (string) DocumentFile::class) {
            return 'file version';
        }
        if ($e === (string) User::class) {
            return 'user account';
        }
        if ($e === (string) Template::class) {
            return 'checklist template';
        }

        return (string) Str::of($e)->afterLast('\\');
    }

    private function fallback(string $h, string $ref): string
    {
        if ($this->log->metadata !== null && is_array($this->log->metadata) && $this->log->metadata !== []) {
            $keys = array_keys($this->log->metadata);
            if (count($keys) > 0) {
                $h .= ' Extra context keys: '.implode(', ', array_slice($keys, 0, 4)).(count($keys) > 4 ? '…' : '');
            }
        }

        return rtrim($h, '.').'.'.($ref !== '' ? ' '.$ref : '');
    }
}
