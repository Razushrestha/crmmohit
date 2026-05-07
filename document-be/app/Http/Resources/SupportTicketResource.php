<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/** @mixin \App\Models\SupportTicket */
class SupportTicketResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'has_unread_messages' => (bool) ($this->resource->has_unread_messages ?? false),
            'unread_messages_count' => (int) ($this->resource->unread_messages_count ?? 0),
            'id' => (string) $this->uuid,
            'organization' => $this->organization ? [
                'id' => (string) $this->organization->uuid,
                'name' => (string) $this->organization->name,
            ] : null,
            'request' => $this->request ? [
                'id' => (string) $this->request->uuid,
                /** Same human-facing code as {@see DocumentRequestResource}. */
                'reference' => 'REQ-'.strtoupper(Str::limit(str_replace('-', '', (string) $this->request->uuid), 6, '')),
            ] : null,
            'reported_by' => $this->reporter ? [
                'id' => (string) $this->reporter->uuid,
                'name' => (string) $this->reporter->name,
                'email' => (string) $this->reporter->email,
            ] : null,
            'assigned_to' => $this->assignee ? [
                'id' => (string) $this->assignee->uuid,
                'name' => (string) $this->assignee->name,
                'email' => (string) $this->assignee->email,
            ] : null,
            'subject' => (string) $this->subject,
            'description' => (string) $this->description,
            'attachments' => $this->attachments ?? [],
            'status' => (string) $this->status,
            'priority' => (string) $this->priority,
            'is_escalated' => (bool) $this->is_escalated,
            'resolution_note' => $this->resolution_note,
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
