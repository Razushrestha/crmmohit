{{ $productName }} — documents requested
{{ str_repeat('=', 36) }}

Hi {{ $applicantName }},

{{ ($organizationName !== '' ? $organizationName : 'Your team') }} has requested documents for your "{{ $templateName }}" application.

Please log in to your secure portal to review the requirements and upload the requested files.

Open your secure document portal (keep this private; do not share):
{{ $magicLink }}

If the button does not work, copy the URL above into your browser.
@if($dueAt)
Please complete your submission by {{ $dueAt }}.
@endif

— Questions
If you have any questions, contact your assigned consultant directly.

Regards,
{{ $productName }} Team
@if(!empty($supportEmail ?? null))

Need help? {{ $supportEmail }}
@endif

This link is for you only. Do not forward it.
