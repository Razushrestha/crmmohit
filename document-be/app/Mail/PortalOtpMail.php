<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class PortalOtpMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    public function __construct(public string $code) {}

    public function build(): self
    {
        return $this
            ->subject('Your document portal verification code')
            ->view('emails.portal_otp');
    }
}
