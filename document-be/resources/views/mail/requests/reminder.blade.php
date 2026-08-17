<x-mail::message>
# Hi {{ $applicantName }},

Just a friendly reminder — **{{ $organizationName }}** is still waiting on some documents for your **{{ $templateName }}**.

@if ($outstandingDocs > 0)
You have **{{ $outstandingDocs }} {{ \Illuminate\Support\Str::plural('document', $outstandingDocs) }}** outstanding
@if ($dueAt)
 and they're due by **{{ $dueAt }}**
@endif
.
@endif

<x-mail::button :url="$magicLink">
Continue uploading documents
</x-mail::button>

If you've already sent everything through another channel, please reach out to your broker so they can update your file.

Thanks,<br>
{{ $organizationName }}
</x-mail::message>
