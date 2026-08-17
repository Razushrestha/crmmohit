@extends('mail.layouts.portal')

@section('title', 'Documents requested — ' . $templateName)

@section('preheader', 'A total of '.$documentCount.' document(s) for '.$templateName.' — open your secure portal to upload.')

@section('content')
@php
    $orgLead = $organizationName !== '' ? $organizationName : 'Your team';
    $docWord = $documentCount === 1 ? 'document' : 'documents';
@endphp
    <p style="margin:0 0 16px 0;">Hi {{ $applicantName }},</p>
    <p style="margin:0 0 12px 0;">
        <strong>{{ $orgLead }}</strong> has requested documents for your <strong>{{ $templateName }}</strong> application.
    </p>
    <p style="margin:0 0 20px 0;">
        A total of <strong>{{ $documentCount }} {{ $docWord }}</strong> have been requested from you. Please access your secure portal to review the requirements and upload your files.
    </p>

    <h2 style="margin:0 0 12px 0;padding:0;font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#737373;">Documents requested</h2>
    @if(count($documentLineItems) > 0)
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;border-collapse:separate;margin:0 0 24px 0;">
            @foreach($documentLineItems as $i => $line)
            <tr>
                <td style="padding:14px 16px;{{ $i > 0 ? ' border-top:1px solid #e4e4e7;' : '' }}">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                        <tr>
                            <td style="padding:0;vertical-align:top;">
                                <p style="margin:0 0 4px 0;font-size:15px;font-weight:600;color:#0a0a0a;">{{ $line['name'] }}</p>
                                @if(!empty($line['category']))
                                    <p style="margin:0 0 6px 0;font-size:12px;color:#737373;">{{ $line['category'] }}</p>
                                @endif
                                @if(!empty($line['description']))
                                    <p style="margin:0;font-size:13px;color:#525252;">{{ $line['description'] }}</p>
                                @endif
                            </td>
                            <td style="padding:0 0 0 12px;vertical-align:top;white-space:nowrap;" align="right">
                                @if($line['is_required'])
                                    <span style="display:inline-block;padding:3px 8px;border-radius:6px;background-color:#f4f4f5;border:1px solid #e4e4e7;font-size:11px;font-weight:600;color:#171717;">Required</span>
                                @else
                                    <span style="display:inline-block;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:500;color:#737373;">Optional</span>
                                @endif
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
            @endforeach
        </table>
    @else
        <p style="margin:0 0 24px 0;padding:12px 14px;border:1px dashed #d4d4d8;border-radius:8px;font-size:14px;color:#525252;">No document list was attached. Your broker may add items shortly — you can use the link below to open your portal at any time.</p>
    @endif

    <p style="margin:0 0 16px 0;">Use the button to open your secure document portal. This link is unique to you and should not be shared with anyone.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;">
        <tr>
            <td style="border-radius:10px;background-color:#171717;">
                <a href="{{ $magicLink }}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#fafafa;text-decoration:none;border-radius:10px;">Open secure document portal</a>
            </td>
        </tr>
    </table>

    <p style="margin:0 0 6px 0;font-size:12px;color:#737373;">If the button does not work, copy and paste this URL into your browser:</p>
    <p style="margin:0 0 20px 0;word-break:break-all;font-size:12px;font-family:ui-monospace,'Cascadia Code','Source Code Pro',Menlo,Consolas,monospace;color:#404040;">{{ $magicLink }}</p>

    @if($dueAt)
        <p style="margin:0 0 20px 0;">Please complete your submission by <strong style="color:#0a0a0a;">{{ $dueAt }}</strong>.</p>
    @endif

    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:0 0 24px 0;border:1px solid #e4e4e7;border-left:3px solid #171717;border-radius:8px;background-color:#fafafa;">
        <tr>
            <td style="padding:16px 18px;">
                <p style="margin:0 0 8px 0;font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#737373;">Questions</p>
                <p style="margin:0;font-size:15px;color:#0a0a0a;">If you have any questions, contact your assigned consultant directly.</p>
            </td>
        </tr>
    </table>

    <p style="margin:0;font-size:15px;">Regards,<br><strong style="color:#0a0a0a;">{{ $productName }} Team</strong></p>
@endsection
