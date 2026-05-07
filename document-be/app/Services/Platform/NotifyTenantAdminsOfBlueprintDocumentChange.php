<?php

namespace App\Services\Platform;

use App\Domain\Enums\UserRole;
use App\Models\User;
use App\Notifications\WorkspaceActivityNotification;

/**
 * When platform operators change default library documents ({@see DocumentLibraryItem} with null
 * organization_id), tenant admins for affected verticals (or all verticals when published globally)
 * receive an in-app notification.
 */
final class NotifyTenantAdminsOfBlueprintDocumentChange
{
    /**
     * @param  'created'|'updated'|'archived'|'deleted'  $action
     */
    public function notify(
        bool $publishedToAllBusinesses,
        string $businessTypeKey,
        string $action,
        string $documentName,
    ): void {
        $payload = $this->payloadFor($action, $documentName);

        $query = User::query()
            ->withoutGlobalScope('organization')
            ->where('is_platform', false)
            ->whereHas('roles', static function ($q): void {
                $q->where('name', UserRole::Admin->value);
            });

        if (! $publishedToAllBusinesses) {
            $query->whereHas('organization', static function ($q) use ($businessTypeKey): void {
                $q->where('business_type', $businessTypeKey);
            });
        }

        $query->cursor()
            ->each(static function (User $user) use ($payload): void {
                $user->notify(new WorkspaceActivityNotification($payload));
            });
    }

    /**
     * @param  'created'|'updated'|'archived'|'deleted'  $action
     * @return array<string, mixed>
     */
    private function payloadFor(string $action, string $documentName): array
    {
        $safeName = $documentName;

        return match ($action) {
            'created' => [
                'type' => 'blueprint_document_created',
                'ui_kind' => 'info',
                'title' => 'New default document',
                'message' => "A new platform default document '{$safeName}' is available in your library.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_library_item',
            ],
            'updated' => [
                'type' => 'blueprint_document_updated',
                'ui_kind' => 'info',
                'title' => 'Default document updated',
                'message' => "The platform default document '{$safeName}' was updated.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_library_item',
            ],
            'archived' => [
                'type' => 'blueprint_document_archived',
                'ui_kind' => 'info',
                'title' => 'Default document archived',
                'message' => "The platform default document '{$safeName}' was set inactive for your library.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_library_item',
            ],
            'deleted' => [
                'type' => 'blueprint_document_deleted',
                'ui_kind' => 'info',
                'title' => 'Default document removed',
                'message' => "The platform default document '{$safeName}' was removed from your library.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_library_item',
            ],
        };
    }
}
