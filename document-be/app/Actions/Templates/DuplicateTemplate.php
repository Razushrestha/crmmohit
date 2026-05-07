<?php

namespace App\Actions\Templates;

use App\Actions\Action;
use App\Domain\Enums\AuditAction;
use App\Models\Template;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

class DuplicateTemplate extends Action
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function execute(User $actor, Template $template): Template
    {
        return DB::transaction(function () use ($actor, $template): Template {
            $copy = Template::create([
                'organization_id' => $actor->organization_id,
                'name' => $template->name.' (Copy)',
                'description' => $template->description,
                'default_due_days' => $template->default_due_days,
                'reminder_schedule' => $template->reminder_schedule,
                'created_by_id' => $actor->id,
            ]);

            foreach ($template->documents()->orderBy('position')->get() as $position => $doc) {
                $copy->documents()->create([
                    'document_library_item_id' => $doc->document_library_item_id,
                    'name' => $doc->name,
                    'category' => $doc->category,
                    'description' => $doc->description,
                    'is_required' => $doc->is_required,
                    'applies_to_primary' => $doc->applies_to_primary,
                    'applies_to_secondary' => $doc->applies_to_secondary,
                    'accepted_formats' => $doc->accepted_formats,
                    'max_size_mb' => $doc->max_size_mb,
                    'visibility_rules' => $doc->visibility_rules,
                    'position' => $position,
                ]);
            }

            $this->auditLogger->log(
                AuditAction::TemplateCreated,
                actor: $actor,
                entityType: Template::class,
                entityId: $copy->id,
                afterState: ['source_template_id' => $template->id]
            );

            return $copy->load(['documents.libraryItem']);
        });
    }
}
