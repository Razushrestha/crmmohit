<?php

namespace App\Actions\Templates;

use App\Actions\Action;
use App\Domain\Enums\AuditAction;
use App\Models\Template;
use App\Models\User;
use App\Services\Audit\AuditLogger;

class DeleteTemplate extends Action
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function execute(User $actor, Template $template): void
    {
        $this->auditLogger->log(
            AuditAction::TemplateDeleted,
            actor: $actor,
            entityType: Template::class,
            entityId: $template->id,
            beforeState: ['name' => $template->name],
            afterState: ['deleted' => true],
        );

        $template->forceFill(['deleted_by_id' => $actor->id])->save();
        $template->delete();
    }
}
