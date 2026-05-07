<?php

namespace App\Actions\Users;

use RuntimeException;

final class TeamMemberLimitReachedException extends RuntimeException
{
    public function __construct(
        private readonly int $limit,
        private readonly int $currentMembers,
    ) {
        parent::__construct('team_member_limit_reached');
    }

    public function limit(): int
    {
        return $this->limit;
    }

    public function currentMembers(): int
    {
        return $this->currentMembers;
    }
}

