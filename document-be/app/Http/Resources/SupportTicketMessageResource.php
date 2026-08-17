<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\SupportTicketMessage */
class SupportTicketMessageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->uuid,
            'body' => (string) $this->body,
            'attachments' => $this->attachments ?? [],
            'author' => $this->author ? [
                'id' => (string) $this->author->uuid,
                'name' => (string) $this->author->name,
                'email' => (string) $this->author->email,
                'is_platform' => (bool) $this->author->is_platform,
            ] : null,
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
