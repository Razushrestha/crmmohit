<?php

namespace App\Actions\Comments;

use App\Actions\Action;
use App\Domain\Enums\AuditAction;
use App\Mail\Requests\ApplicantPortalMessageMail;
use App\Models\Comment;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Notifications\CommentMentionedNotification;
use App\Services\Audit\AuditLogger;
use App\Services\Comments\CommentMentionParser;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class CreateComment extends Action
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly CommentMentionParser $mentionParser,
    ) {}

    public function execute(
        User $actor,
        DocumentRequest $request,
        ?Document $document,
        string $body,
        string $audience = 'team',
    ): Comment {
        $mentions = $this->mentionParser->parse($body, (int) $request->organization_id);
        $meta = count($mentions) > 0 ? ['mentions' => $mentions] : [];
        $isApplicantAudience = $audience === 'applicant';
        if ($isApplicantAudience) {
            $meta['portal_direction'] = 'to_applicant';
        }

        $comment = $request->comments()->create([
            'document_id' => $isApplicantAudience ? null : $document?->id,
            'user_id' => $actor->id,
            'kind' => $isApplicantAudience ? Comment::KIND_PORTAL : Comment::KIND_COMMENT,
            'body' => $body,
            'meta' => count($meta) > 0 ? $meta : null,
        ]);

        $this->auditLogger->log(
            AuditAction::CommentCreated,
            actor: $actor,
            entityType: Comment::class,
            entityId: $comment->id,
            afterState: [
                'request_id' => $request->id,
                'request_uuid' => (string) $request->uuid,
                'document_id' => $document?->id,
                'document_uuid' => $document !== null ? (string) $document->uuid : null,
                'comment_uuid' => (string) $comment->uuid,
                'kind' => $comment->kind,
                'body_excerpt' => Str::limit(trim($body), 240, '…'),
            ],
        );

        $this->notifyMentionedUsers(
            actor: $actor,
            request: $request,
            comment: $comment,
            mentions: $mentions,
        );
        $this->notifyApplicant(
            actor: $actor,
            request: $request,
            body: $body,
            isApplicantAudience: $isApplicantAudience,
        );

        return $comment->fresh(['author']);
    }

    /**
     * @param  list<array{id: string, name: string, email: string}>  $mentions
     */
    private function notifyMentionedUsers(
        User $actor,
        DocumentRequest $request,
        Comment $comment,
        array $mentions,
    ): void {
        if ($mentions === []) {
            return;
        }

        $mentionedUuids = collect($mentions)
            ->pluck('id')
            ->filter(fn ($id) => is_string($id) && trim($id) !== '')
            ->unique()
            ->values()
            ->all();
        if ($mentionedUuids === []) {
            return;
        }

        User::query()
            ->where('organization_id', $request->organization_id)
            ->whereIn('uuid', $mentionedUuids)
            ->get()
            ->reject(fn (User $user) => $user->id === $actor->id)
            ->each(fn (User $user) => $user->notify(
                new CommentMentionedNotification($actor, $request, $comment)
            ));
    }

    private function notifyApplicant(User $actor, DocumentRequest $request, string $body, bool $isApplicantAudience): void
    {
        if (! $isApplicantAudience) {
            return;
        }
        if (! is_string($request->primary_applicant_email) || trim($request->primary_applicant_email) === '') {
            return;
        }

        Mail::to($request->primary_applicant_email)->queue(new ApplicantPortalMessageMail(
            request: $request,
            actor: $actor,
            messageBody: $body,
        ));
    }
}
