<?php

namespace App\Mail;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Sent when a platform operator provisions a tenant without setting the primary admin password.
 */
class TenantPrimaryAdminInvitationMail extends Mailable implements ShouldQueue
{
    use Queueable;
    use SerializesModels;

    public string $inviteUrl;

    public string $organizationName;

    public string $inviteeName;

    public string $productName;

    public function __construct(
        public Organization $organization,
        public User $invitedUser,
        public string $plainToken,
    ) {
        $base = rtrim((string) config('smartdocs.tenant_app.base_url', ''), '/');
        $this->inviteUrl = $base.'/accept-invitation?token='.rawurlencode($this->plainToken);
        $this->organizationName = (string) $this->organization->name;
        $this->inviteeName = (string) $this->invitedUser->name;
        $this->productName = (string) config('app.name', 'SmartDocs');
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            to: [(string) $this->invitedUser->email],
            subject: "You're invited to {$this->productName}",
        );
    }

    public function content(): Content
    {
        return new Content(
            html: 'mail.tenant-primary-admin-invitation',
            text: 'mail.tenant-primary-admin-invitation-text',
        );
    }
}
