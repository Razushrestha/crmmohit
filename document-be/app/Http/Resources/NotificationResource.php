<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Notifications\DatabaseNotification;

/** @mixin DatabaseNotification */
class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $data = is_array($this->data) ? $this->data : [];

        return [
            'id' => (string) $this->id,
            'type' => (string) ($data['type'] ?? class_basename((string) $this->type)),
            'ui_kind' => $this->resolveUiKind($data),
            'title' => (string) ($data['title'] ?? 'Notification'),
            'message' => (string) ($data['message'] ?? ''),
            'action_url' => isset($data['action_url']) ? (string) $data['action_url'] : null,
            'link_path' => $this->resolveLinkPath($data),
            'request_id' => isset($data['request_id']) ? (string) $data['request_id'] : null,
            'document_uuid' => isset($data['document_uuid']) ? (string) $data['document_uuid'] : null,
            'comment_id' => isset($data['comment_id']) ? (string) $data['comment_id'] : null,
            'entity_type' => isset($data['entity_type']) ? (string) $data['entity_type'] : null,
            'entity_id' => isset($data['entity_id']) ? (string) $data['entity_id'] : null,
            'client_name' => isset($data['client_name']) ? (string) $data['client_name'] : null,
            'actor_name' => isset($data['actor_name']) ? (string) $data['actor_name'] : null,
            'read' => $this->read_at !== null,
            'read_at' => optional($this->read_at)->toIso8601String(),
            'created_at' => optional($this->created_at)->toIso8601String(),
        ];
    }

    /** @param  array<string, mixed>  $data */
    private function resolveUiKind(array $data): string
    {
        $kind = isset($data['ui_kind']) ? (string) $data['ui_kind'] : '';

        return in_array($kind, ['success', 'warning', 'error', 'info'], true)
            ? $kind
            : 'info';
    }

    /** @param  array<string, mixed>  $data */
    private function resolveLinkPath(array $data): ?string
    {
        if (isset($data['link_path']) && is_string($data['link_path']) && trim($data['link_path']) !== '') {
            return $data['link_path'];
        }

        if (! empty($data['action_url']) && is_string($data['action_url'])) {
            $parsed = parse_url($data['action_url']);
            if (is_array($parsed) && isset($parsed['path']) && is_string($parsed['path'])) {
                $out = $parsed['path'];
                if (! empty($parsed['query']) && is_string($parsed['query'])) {
                    $out .= '?'.$parsed['query'];
                }
                if (! empty($parsed['fragment']) && is_string($parsed['fragment'])) {
                    $out .= '#'.$parsed['fragment'];
                }

                return $out;
            }
        }

        if (! empty($data['request_id'])) {
            return $this->relativeRequestLink(
                (string) $data['request_id'],
                isset($data['document_uuid']) ? (string) $data['document_uuid'] : null,
                isset($data['comment_id']) ? (string) $data['comment_id'] : null,
            );
        }

        return null;
    }

    private function relativeRequestLink(string $requestUuid, ?string $documentUuid, ?string $commentUuid): string
    {
        $query = [];
        if ($documentUuid !== null && $documentUuid !== '') {
            $query['document'] = $documentUuid;
        }
        if ($commentUuid !== null && $commentUuid !== '') {
            $query['comment'] = $commentUuid;
        }

        $path = '/requests/'.$requestUuid;
        $qs = http_build_query($query);
        $suffix = $qs !== '' ? '?'.$qs : '';
        if ($commentUuid !== null && $commentUuid !== '') {
            $suffix .= '#request-activity';
        }

        return $path.$suffix;
    }
}
