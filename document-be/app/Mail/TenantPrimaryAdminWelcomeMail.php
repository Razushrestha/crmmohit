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
 * Sent when a platform operator provisions a tenant and sets the primary admin password.
 * Never includes the password — operators share credentials out of band if needed.
 */
class TenantPrimaryAdminWelcomeMail extends Mailable implements ShouldQueue
{
    use Queueable;
    use SerializesModels;

    public string $loginUrl;

    public string $organizationName;

    public string $adminName;

    public string $productName;

    public function __construct(
        public Organization $organization,
        public User $adminUser,
    ) {
        $base = rtrim((string) config('smartdocs.tenant_app.base_url', ''), '/');
        $this->loginUrl = $base !== '' ? $base.'/login' : '';
        $this->organizationName = (string) $this->organization->name;
        $this->adminName = (string) $this->adminUser->name;
        $this->productName = (string) config('app.name', 'SmartDocs');
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            to: [(string) $this->adminUser->email],
            subject: 'Your '.$this->productName.' organization is ready',
        );
    }

    public function content(): Content
    {
        return new Content(
            html: 'mail.tenant-primary-admin-welcome',
            text: 'mail.tenant-primary-admin-welcome-text',
        );
    }
}
