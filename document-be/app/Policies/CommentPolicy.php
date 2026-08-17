<?php

namespace App\Policies;

use App\Models\Comment;
use App\Models\User;

class CommentPolicy
{
    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'broker', 'operations']);
    }

    public function delete(User $user, Comment $comment): bool
    {
        // Authors can delete their own comments within the org; admins
        // can delete any comment in the org. System comments are never
        // deletable (audit integrity).
        if ($comment->kind !== Comment::KIND_COMMENT) {
            return false;
        }

        if ($user->organization_id !== $comment->request?->organization_id) {
            return false;
        }

        return $user->hasRole('admin') || $user->id === $comment->user_id;
    }
}
