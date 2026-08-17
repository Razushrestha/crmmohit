{{ $productName }} — documents requested
{{ str_repeat('=', 36) }}

Hi {{ $applicantName }},

{{ ($organizationName !== '' ? $organizationName : 'Your team') }} has requested documents for your "{{ $templateName }}" application.

A total of {{ $documentCount }} {{ $documentCount === 1 ? 'document has' : 'documents have' }} been requested from you. Please access your secure portal to review the requirements and upload your files.

DOCUMENTS REQUESTED
-------------------
@if(count($documentLineItems) > 0)
@foreach($documentLineItems as $line)
• {{ $line['name'] }}{{ $line['is_required'] ? ' (Required)' : ' (Optional)' }}
@if(!empty($line['category']))
  Category: {{ $line['category'] }}
@endif
@if(!empty($line['description']))
  {{ $line['description'] }}
@endif
@endforeach
@else
(No items listed — open the link below to check your portal.)
@endif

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
