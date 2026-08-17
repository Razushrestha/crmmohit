<?php

namespace App\Support\Portal;

use Illuminate\Support\Str;

/**
 * Renders the portal invitation SMS body for {@see \App\Listeners\SendRequestInvitationSms}.
 * Keep segments small; most carriers charge ~160 UTF-8 GSM-7 code units per segment.
 */
final class RequestInvitationSmsText
{
    public const TEMPLATE_SHORT = 'short';

    public const TEMPLATE_STANDARD = 'standard';

    public const TEMPLATE_DETAILED = 'detailed';

    /**
     * @param  self::TEMPLATE_*  $template
     */
    public static function build(
        string $template,
        string $applicantName,
        string $organizationName,
        string $templateName,
        string $magicLink,
    ): string {
        $name = trim($applicantName) !== '' ? trim($applicantName) : 'there';
        $org = trim($organizationName) !== '' ? trim($organizationName) : 'Your team';
        $checklist = trim($templateName) !== '' ? trim($templateName) : null;
        $first = Str::of($name)->explode(' ')->first();
        if ($first === null || $first === '') {
            $first = 'there';
        }

        $detailedSecond = $checklist !== null
            ? "Documents are now required for your {$checklist} application."
            : 'Documents are now required for your application.';

        return match ($template) {
            self::TEMPLATE_SHORT => "Hi {$first},\n\nDocuments have been requested for your application.\n\nPlease upload them via your secure portal:\n{$magicLink}",
            self::TEMPLATE_DETAILED => "Hi {$first},\n\n{$detailedSecond}\n\nPlease access your secure portal to review the requested items and submit them before the due date:\n{$magicLink}",
            default => "Hi {$first},\n\n{$org} has requested documents for your application.\n\nPlease review the requirements and upload your files through your secure portal:\n{$magicLink}",
        };
    }
}
