@component('mail::message')
# Support ticket completed

Your support ticket has been marked as **completed**.

**Subject:** {{ $ticket->subject }}

@if($ticket->resolution_note)
**Resolution note:** {{ $ticket->resolution_note }}
@endif

If you still need help, you can reply in the support section of your admin portal and our team will reopen the conversation.

Thanks,<br>
{{ $ticket->organization?->name ?? 'SmartDocs' }} Support
@endcomponent
