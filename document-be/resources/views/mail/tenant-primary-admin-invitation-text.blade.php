Hi {{ $inviteeName }},

You've been invited as the first administrator for {{ $organizationName }} on {{ $productName }}.

Accept invitation and set your password:
{{ $inviteUrl }}

This link expires on {{ optional($invitedUser->invitation_expires_at)->toDayDateTimeString() ?? 'soon' }}.
