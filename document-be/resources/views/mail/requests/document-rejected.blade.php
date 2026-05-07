<x-mail::message>
# Hi {{ $applicantName }},

Your broker has reviewed **{{ $documentName }}** and asked for a replacement.

@if ($rejectReason)
**Reason:**
> {{ $rejectReason }}
@endif

You can upload a new version directly through your secure portal:

<x-mail::button :url="$magicLink">
Upload a replacement
</x-mail::button>

If you're unsure what to change, reply to this email or contact your broker.

Thanks,<br>
Your broker team
</x-mail::message>
