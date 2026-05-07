<?php

namespace App\Http\Resources\Platform;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Cross-tenant platform staff summary (no PII beyond name/email in staff console).
 *
 * @mixin User
 */
class PlatformOperatorUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'name' => $this->name,
            'email' => $this->email,
            'is_platform' => (bool) $this->is_platform,
            'roles' => $this->getRoleNames()->values(),
            'last_login_at' => optional($this->last_login_at)->toIso8601String(),
            'last_login_ip' => $this->last_login_ip,
            'created_at' => optional($this->created_at)->toIso8601String(),
        ];
    }
}
