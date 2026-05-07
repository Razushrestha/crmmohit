@component('mail::message')
# Request completed

**{{ $request->primary_applicant_name }}** has had every required document approved.

@if($request->template_name)
**Checklist:** {{ $request->template_name }}
@endif

@php($dashboardUrl = rtrim((string) config('portal.url'), '/').'/requests/'.$request->uuid)
@component('mail::button', ['url' => $dashboardUrl])
Open request
@endcomponent

Thanks,<br>
{{ $request->organization?->name ?? 'SmartDocs' }}
@endcomponent
