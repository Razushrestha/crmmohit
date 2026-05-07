<?php

namespace App\Notifications;

use App\Models\Comment;
use App\Models\DocumentRequest;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

class CommentMentionedNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly User $actor,
        private readonly DocumentRequest $request,
        private readonly Comment $comment,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'comment_mentioned',
            'ui_kind' => 'info',
            'title' => $this->actor->name.' mentioned you in a client comment',
            'message' => $this->buildMessageBody(),
            'action_url' => $this->actionUrl(),
            'link_path' => '/requests/'.(string) $this->request->uuid
                .'?comment='.(string) $this->comment->uuid
                .'#request-activity',
            'request_id' => (string) $this->request->uuid,
            'comment_id' => (string) $this->comment->uuid,
            'client_name' => (string) $this->request->primary_applicant_name,
            'actor_name' => (string) $this->actor->name,
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject($this->actor->name.' mentioned you in SmartDocs')
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line($this->buildMessageBody())
            ->line('Comment preview: "'.Str::limit((string) $this->comment->body, 180).'"')
            ->action('Open comment', $this->actionUrl())
            ->line('This link takes you directly to the request activity thread.');

        if (method_exists($notifiable, 'bccContactEmailForNotifications')) {
            $bcc = $notifiable->bccContactEmailForNotifications();
            if (is_string($bcc) && trim($bcc) !== '') {
                $mail->withSymfonyMessage(function (\Symfony\Component\Mime\Email $message) use ($bcc): void {
                    $message->bcc($bcc);
                });
            }
        }

        return $mail;
    }

    private function buildMessageBody(): string
    {
        $client = (string) $this->request->primary_applicant_name;
        $template = trim((string) ($this->request->template_name ?? ''));
        if ($template !== '') {
            return sprintf(
                '%s mentioned you on %s (%s).',
                $this->actor->name,
                $client,
                $template
            );
        }

        return sprintf('%s mentioned you on %s.', $this->actor->name, $client);
    }

    private function actionUrl(): string
    {
        $base = rtrim((string) config('smartdocs.referral.frontend_base_url', config('app.url')), '/');

        return $base.'/requests/'.(string) $this->request->uuid.
            '?comment='.(string) $this->comment->uuid.
            '#request-activity';
    }
}
