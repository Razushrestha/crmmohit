<?php

namespace App\Services\Audit;

use App\Domain\Enums\ActorType;
use App\Models\AuditLog;
use App\Models\User;

/**
 * Resolves a human “who” label, including when the user row is missing
 * (deleted account) and for portal or automated actors.
 */
final class AuditLogActorLabel
{
    public static function forLog(AuditLog $log): string
    {
        if ($log->actor_user_id !== null) {
            if ($log->relationLoaded('actor') && $log->actor instanceof User) {
                $name = trim((string) $log->actor->name);

                return $name !== '' ? $name : (string) ($log->actor->email ?? 'User #'.$log->actor_user_id);
            }

            return 'Former user (ID '.$log->actor_user_id.' — account no longer in directory)';
        }

        $t = $log->actor_type instanceof ActorType
            ? $log->actor_type
            : ActorType::tryFrom((string) ($log->actor_type ?? ''));

        if ($t === null) {
            return 'System';
        }

        return match ($t) {
            ActorType::Applicant => 'Applicant (client portal)',
            ActorType::System, ActorType::Job => 'System (automated)',
            ActorType::User => 'System (automated)',
            ActorType::Anonymous => 'Anonymous',
        };
    }
}
