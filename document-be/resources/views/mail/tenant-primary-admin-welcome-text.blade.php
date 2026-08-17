Hi {{ $adminName }},

{{ $organizationName }} has been created on {{ $productName }}, and you are set up as the first administrator.

@if ($loginUrl !== '')
Sign in to the broker portal:
{{ $loginUrl }}
@else
Your platform team will tell you where to sign in.
@endif

Use this email address ({{ $adminUser->email }}) to log in. If the platform operator set an initial password for you, use it on first sign-in and change it afterward in your account settings. For security, passwords are never sent by email.

If you didn't expect this message, contact your SmartDocs platform administrator.
