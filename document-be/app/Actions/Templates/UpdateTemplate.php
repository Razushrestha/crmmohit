<?php

namespace App\Actions\Templates;

use App\Actions\Action;
use App\Domain\Enums\AuditAction;
use App\Models\DocumentLibraryItem;
use App\Models\Template;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

class UpdateTemplate extends Action
{
    private const DEFAULT_ACCEPTED_FORMATS = ['pdf', 'jpg', 'png', 'docx', 'xlsx'];

    public function __construct(private readonly AuditLogger $auditLogger) {}

    /**
     * Replaces the template's document set wholesale to keep the editor
     * semantics simple (no per-row patch). Template edits NEVER back-fill
     * into existing requests — those captured a snapshot at send-time.
     *
     * @param  array<int, array{name: string, category?: ?string, description?: ?string, is_required?: bool, applies_to_primary?: bool, applies_to_secondary?: bool, accepted_formats?: ?array<int, string>, max_size_mb?: int, visibility_rules?: ?array<string, mixed>, document_library_item_uuid?: ?string}>  $documents
     * @param  array<int, int>|null  $reminderSchedule
     * @param  array<int, string>|null  $reminderChannels
     */
    public function execute(
        User $actor,
        Template $template,
        string $name,
        ?string $description,
        int $defaultDueDays,
        ?array $reminderSchedule,
        ?array $reminderChannels,
        array $documents,
    ): Template {
        return DB::transaction(function () use (
            $actor, $template, $name, $description, $defaultDueDays, $reminderSchedule, $reminderChannels, $documents
        ): Template {
            $before = [
                'name' => $template->name,
                'document_count' => $template->documents()->count(),
            ];

            $template->update([
                'name' => $name,
                'description' => $description,
                'default_due_days' => $defaultDueDays,
                'reminder_schedule' => $reminderSchedule,
                'reminder_channels' => $reminderChannels,
            ]);

            $template->documents()->delete();

            foreach ($documents as $position => $doc) {
                $libraryItemId = null;
                if (! empty($doc['document_library_item_uuid'])) {
                    $libraryItemId = DocumentLibraryItem::query()
                        ->where('uuid', $doc['document_library_item_uuid'])
                        ->where('organization_id', $actor->organization_id)
                        ->where('status', DocumentLibraryItem::STATUS_ACTIVE)
                        ->value('id');
                }

                $template->documents()->create([
                    'document_library_item_id' => $libraryItemId,
                    'name' => $doc['name'],
                    'category' => $doc['category'] ?? null,
                    'description' => $doc['description'] ?? null,
                    'is_required' => $doc['is_required'] ?? true,
                    'applies_to_primary' => $doc['applies_to_primary'] ?? true,
                    'applies_to_secondary' => $doc['applies_to_secondary'] ?? false,
                    'accepted_formats' => $doc['accepted_formats'] ?? self::DEFAULT_ACCEPTED_FORMATS,
                    'max_size_mb' => $doc['max_size_mb'] ?? 20,
                    'visibility_rules' => $doc['visibility_rules'] ?? null,
                    'position' => $position,
                ]);
            }

            $this->auditLogger->log(
                AuditAction::TemplateUpdated,
                actor: $actor,
                entityType: Template::class,
                entityId: $template->id,
                beforeState: $before,
                afterState: [
                    'name' => $template->name,
                    'document_count' => count($documents),
                ],
            );

            return $template->fresh(['documents.libraryItem']);
        });
    }
}
