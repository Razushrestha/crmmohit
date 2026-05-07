<?php

namespace App\Services\Comments;

use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Extracts @uuid and @user@org-email mentions scoped to a single
 * organization. Storing public UUIDs avoids leaking internal numeric ids.
 */
final class CommentMentionParser
{
    /**
     * @return list<array{id: string, name: string, email: string}>
     */
    public function parse(string $body, int $organizationId): array
    {
        $byUuid = $this->matchUuids($body, $organizationId);
        $byEmail = $this->matchEmails($body, $organizationId);
        $byHandle = $this->matchHandles($body, $organizationId);

        return $byUuid
            ->merge($byEmail)
            ->merge($byHandle)
            ->unique('id')
            ->values()
            ->all();
    }

    /**
     * @return Collection<int, array{id: string, name: string, email: string}>
     */
    private function matchUuids(string $body, int $organizationId): Collection
    {
        preg_match_all(
            '/@([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/i',
            $body,
            $m,
        );
        if (empty($m[1])) {
            return collect();
        }

        $uuids = array_unique($m[1]);
        $users = User::query()
            ->where('organization_id', $organizationId)
            ->whereIn('uuid', $uuids)
            ->get();

        return $users->map(fn (User $u) => $this->mapUser($u));
    }

    /**
     * @return Collection<int, array{id: string, name: string, email: string}>
     */
    private function matchEmails(string $body, int $organizationId): Collection
    {
        preg_match_all(
            '/@([a-zA-Z0-9._%+\'-]+@[a-zA-Z0-9.\'-]+\.[a-zA-Z]{2,})/',
            $body,
            $m,
        );
        if (empty($m[1])) {
            return collect();
        }
        $emails = array_unique(array_map('strtolower', $m[1]));
        $users = User::query()
            ->where('organization_id', $organizationId)
            ->whereIn('email', $emails)
            ->get();

        return $users->map(fn (User $u) => $this->mapUser($u));
    }

    /**
     * @return Collection<int, array{id: string, name: string, email: string}>
     */
    private function matchHandles(string $body, int $organizationId): Collection
    {
        preg_match_all(
            '/(?:^|[\s(])@([a-zA-Z][a-zA-Z0-9._-]{1,63})\b/',
            $body,
            $m,
        );
        if (empty($m[1])) {
            return collect();
        }

        $handles = array_values(array_unique(array_map(
            static fn (string $token): string => strtolower(trim($token)),
            $m[1],
        )));

        $found = collect();
        foreach ($handles as $handle) {
            if ($handle === '') {
                continue;
            }
            // Skip local-part tokens that came from explicit email mentions.
            if (preg_match('/@'.preg_quote($handle, '/').'@/i', $body) === 1) {
                continue;
            }

            $user = User::query()
                ->where('organization_id', $organizationId)
                ->where(function ($q) use ($handle): void {
                    $q->whereRaw('LOWER(name) LIKE ?', [$handle.'%'])
                        ->orWhereRaw('LOWER(email) LIKE ?', [$handle.'@%']);
                })
                ->orderBy('name')
                ->first();

            if ($user instanceof User) {
                $found->push($this->mapUser($user));
            }
        }

        return $found;
    }

    private function mapUser(User $u): array
    {
        return [
            'id' => (string) $u->uuid,
            'name' => (string) $u->name,
            'email' => (string) $u->email,
        ];
    }
}
