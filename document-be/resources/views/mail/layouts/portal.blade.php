{{--
  Transactional email shell — table layout + inline styles for client support.
  Visual language mirrors the app (neutral zinc palette, shadcn-style radius, system fonts).
--}}
@php
    $product = $productName ?? config('app.name', 'SmartDocs');
    $org = $organizationName ?? '';
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="color-scheme" content="light">
    <title>@hasSection('title')@yield('title')@else{{ $product }}@endif</title>
</head>
<body style="margin:0;padding:0;width:100%;background-color:#f4f4f5;">
@hasSection('preheader')
    <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#f4f4f5;opacity:0;">@yield('preheader')</div>
@endif
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color:#f4f4f5;">
        <tr>
            <td align="center" style="padding:32px 16px 24px 16px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width:600px;border-collapse:separate;">

                    {{-- Header --}}
                    <tr>
                        <td style="background-color:#171717;border-radius:10px 10px 0 0;padding:20px 24px;border:1px solid #171717;border-bottom:0;">
                            <p style="margin:0 0 4px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#a1a1aa;">{{ $product }}</p>
                            <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:18px;font-weight:600;color:#fafafa;letter-spacing:-0.02em;">{{ $org !== '' ? $org : 'Your broker' }}</p>
                        </td>
                    </tr>

                    {{-- Body --}}
                    <tr>
                        <td style="background-color:#ffffff;border:1px solid #e4e4e7;border-top:0;border-radius:0 0 10px 10px;padding:28px 24px 32px 24px;">
                            <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#0a0a0a;">
                                @yield('content')
                            </div>
                        </td>
                    </tr>

                    {{-- Footer --}}
                    <tr>
                        <td style="padding:20px 8px 0 8px;">
                            <p style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#737373;">
                                @if($org !== '')
                                    Sent on behalf of <strong style="color:#404040;">{{ $org }}</strong> using {{ $product }}.
                                @else
                                    Sent with {{ $product }}.
                                @endif
                            </p>
                            <p style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#737373;">
                                This link is for you only. Do not forward it.
                            </p>
@isset($supportEmail)
@if($supportEmail)
                            <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#737373;">
                                Need help? <a href="mailto:{{ $supportEmail }}" style="color:#171717;font-weight:600;">{{ $supportEmail }}</a>
                            </p>
@endif
@endisset
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>
