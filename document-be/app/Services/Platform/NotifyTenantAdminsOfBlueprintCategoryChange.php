<?php

namespace App\Services\Platform;

use App\Domain\Enums\UserRole;
use App\Models\User;
use App\Notifications\WorkspaceActivityNotification;

/**
 * When platform operators change default document categories for a vertical ({@see PlatformIndustry}
 * / {@see DocumentCategory} with null organization_id), tenant admins on matching orgs should see
 * an in-app notification. Categories remain available implicitly via {@see \App\Http\Controllers\Api\V1\DocumentCategoryController::index}.
 */
final class NotifyTenantAdminsOfBlueprintCategoryChange
{
    /**
     * @param  'created'|'released'|'updated'|'archived'|'deleted'  $action
     */
    public function notify(string $businessTypeKey, string $action, string $categoryName): void
    {
        $payload = $this->payloadFor($action, $categoryName);

        User::query()
            ->withoutGlobalScope('organization')
            ->where('is_platform', false)
            ->whereHas('organization', static function ($q) use ($businessTypeKey): void {
                $q->where('business_type', $businessTypeKey);
            })
            ->whereHas('roles', static function ($q): void {
                $q->where('name', UserRole::Admin->value);
            })
            ->cursor()
            ->each(static function (User $user) use ($payload): void {
                $user->notify(new WorkspaceActivityNotification($payload));
            });
    }

    /**
     * @param  'created'|'released'|'updated'|'archived'|'deleted'  $action
     *
     * @return array<string, mixed>
     */
    private function payloadFor(string $action, string $categoryName): array
    {
        $safeName = $categoryName;

        return match ($action) {
            'created' => [
                'type' => 'blueprint_category_created',
                'ui_kind' => 'info',
                'title' => 'New category added',
                'message' => "A new category '{$safeName}' has been added to your business. Please review and configure if needed.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_category',
            ],
            'released' => [
                'type' => 'blueprint_category_released',
                'ui_kind' => 'info',
                'title' => 'New category available',
                'message' => "The category '{$safeName}' is now available in your portal.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_category',
            ],
            'updated' => [
                'type' => 'blueprint_category_updated',
                'ui_kind' => 'info',
                'title' => 'Category updated',
                'message' => "The platform default category '{$safeName}' for your business was updated.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_category',
            ],
            'archived' => [
                'type' => 'blueprint_category_archived',
                'ui_kind' => 'info',
                'title' => 'Category archived',
                'message' => "The platform default category '{$safeName}' was archived (set inactive) for your business vertical.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_category',
            ],
            'deleted' => [
                'type' => 'blueprint_category_deleted',
                'ui_kind' => 'info',
                'title' => 'Category removed',
                'message' => "The platform default category '{$safeName}' was removed for your business vertical.",
                'link_path' => '/documents',
                'entity_type' => 'blueprint_document_category',
            ],
        };
    }
}
