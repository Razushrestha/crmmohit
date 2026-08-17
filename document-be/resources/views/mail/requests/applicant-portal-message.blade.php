@component('mail::message')
# You have a new message

Hi {{ \Illuminate\Support\Str::of($request->primary_applicant_name)->explode(' ')->first() ?: 'there' }},

{{ $actor->name }} sent you a message regarding your document request:

@component('mail::panel')
{{ $messageBody }}
@endcomponent

Click below to open your secure portal and reply:

@component('mail::button', ['url' => $magicLink])
Open portal and reply
@endcomponent

If you did not expect this message, please contact support.

Thanks,<br>
{{ config('app.name') }}
@endcomponent
