<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Invitation</title>
</head>
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #111;">
<p>Hi {{ $inviteeName }},</p>
<p>You’ve been invited as the first administrator for <strong>{{ $organizationName }}</strong> on {{ $productName }}.</p>
<p><a href="{{ $inviteUrl }}" style="color: #2563eb;">Accept invitation and set your password</a></p>
<p>If the button doesn’t work, paste this link into your browser:<br><span style="word-break: break-all;">{{ $inviteUrl }}</span></p>
<p>This link expires on {{ optional($invitedUser->invitation_expires_at)->toDayDateTimeString() ?? 'soon' }}.</p>
</body>
</html>
