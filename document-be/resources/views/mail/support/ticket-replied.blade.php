@component('mail::message')
# New update on your support ticket

Our platform support team replied to your ticket.

**Subject:** {{ $ticket->subject }}

**Support response:**
@if(trim((string) $message->body) !== '')
{{ $message->body }}
@else
<i>(No text — see attachments below.)</i>
@endif

@if(!empty($message->attachments))
**Attachments ({{ count($message->attachments) }}):**
@foreach($message->attachments as $att)
- {{ $att['filename'] ?? 'File' }}
@endforeach
@endif

Please reply in your admin portal support conversation if you need more help.

Thanks,<br>
{{ $ticket->organization?->name ?? 'SmartDocs' }} Support
@endcomponent

