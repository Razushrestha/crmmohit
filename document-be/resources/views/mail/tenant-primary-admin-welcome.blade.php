<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Organization ready</title>
</head>
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #111;">
<p>Hi {{ $adminName }},</p>
<p><strong>{{ $organizationName }}</strong> has been created on {{ $productName }}, and you are set up as the first administrator.</p>
@if ($loginUrl !== '')
<p><a href="{{ $loginUrl }}" style="color: #2563eb;">Sign in to the broker portal</a></p>
<p>If the link doesn’t work, open this URL in your browser:<br><span style="word-break: break-all;">{{ $loginUrl }}</span></p>
@else
<p>Your platform team will tell you where to sign in.</p>
@endif
<p>Use this email address (<strong>{{ $adminUser->email }}</strong>) to log in. If the platform operator set an initial password for you, use it on first sign-in and change it afterward in your account settings. For security, passwords are never sent by email.</p>
<p>If you didn’t expect this message, contact your SmartDocs platform administrator.</p>
</body>
</html>
