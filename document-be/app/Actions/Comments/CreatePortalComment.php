<?php

namespace App\Actions\Comments;

use App\Actions\Action;
use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\Comment;
use App\Models\DocumentRequest;
use App\Services\Audit\AuditLogger;
use App\Services\Comments\CommentMentionParser;
use Illuminate\Support\Str;

class CreatePortalComment extends Action
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly CommentMentionParser $mentionParser,
    ) {}

    public function execute(DocumentRequest $request, string $body): Comment
    {
        $mentions = $this->mentionParser->parse($body, (int) $request->organization_id);
        $meta = count($mentions) > 0 ? ['mentions' => $mentions] : [];
        $meta['portal_direction'] = 'from_applicant';

        $comment = $request->comments()->create([
            'document_id' => null,
            'user_id' => null,
            'kind' => Comment::KIND_PORTAL,
            'body' => $body,
            'meta' => $meta,
        ]);

        $this->auditLogger->log(
            AuditAction::CommentCreated,
            actor: null,
            actorType: ActorType::Applicant,
            entityType: Comment::class,
            entityId: $comment->id,
            afterState: [
                'request_id' => $request->id,
                'request_uuid' => (string) $request->uuid,
                'source' => 'portal',
                'comment_uuid' => (string) $comment->uuid,
                'kind' => $comment->kind,
                'body_excerpt' => Str::limit(trim($body), 240, '…'),
            ],
            organizationId: $request->organization_id,
        );

        return $comment->fresh();
    }
}
