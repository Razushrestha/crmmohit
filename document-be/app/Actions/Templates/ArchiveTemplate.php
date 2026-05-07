<?php

namespace App\Actions\Templates;

use App\Actions\Action;
use App\Domain\Enums\AuditAction;
use App\Models\Template;
use App\Models\User;
use App\Services\Audit\AuditLogger;

class ArchiveTemplate extends Action
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function execute(User $actor, Template $template): Template
    {
        if ($template->archived_at !== null) {
            return $template;
        }

        $template->archived_at = now();
        $template->save();

        $this->auditLogger->log(
            AuditAction::TemplateArchived,
            actor: $actor,
            entityType: Template::class,
            entityId: $template->id,
        );

        return $template;
    }
}
