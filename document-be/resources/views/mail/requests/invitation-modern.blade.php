@extends('mail.layouts.portal')

@section('title', 'Documents requested — ' . $templateName)

@section('preheader', 'Open your secure portal for '.$templateName.' — review what is required and upload.')

@section('content')
@php
    $orgLead = $organizationName !== '' ? $organizationName : 'Your team';
@endphp
    <p style="margin:0 0 16px 0;">Hi {{ $applicantName }},</p>
    <p style="margin:0 0 12px 0;">
        <strong>{{ $orgLead }}</strong> has requested documents for your <strong>{{ $templateName }}</strong> application.
    </p>
    <p style="margin:0 0 24px 0;">
        Please log in to your secure portal to review the requirements and upload the requested files.
    </p>

    <p style="margin:0 0 16px 0;">Use the button to open your secure document portal. This link is unique to you and should not be shared with anyone.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;">
        <tr>
            <td style="border-radius:10px;background:#4f46e5;">
                <a href="{{ $magicLink }}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open secure document portal</a>
            </td>
        </tr>
    </table>

    <p style="margin:0 0 6px 0;font-size:12px;color:#6b7280;">If the button does not work, copy and paste this URL into your browser:</p>
    <p style="margin:0 0 20px 0;word-break:break-all;font-size:12px;font-family:ui-monospace,Menlo,Consolas,monospace;color:#4b5563;">{{ $magicLink }}</p>

    @if($dueAt)
        <p style="margin:0 0 20px 0;">Please complete your submission by <strong style="color:#111827;">{{ $dueAt }}</strong>.</p>
    @endif

    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:0 0 24px 0;border:1px solid #e5e7eb;border-left:3px solid #4f46e5;border-radius:10px;background:#f9fafb;">
        <tr>
            <td style="padding:16px 18px;">
                <p style="margin:0 0 8px 0;font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#6b7280;">Questions</p>
                <p style="margin:0;font-size:15px;color:#111827;">If you have any questions, contact your assigned consultant directly.</p>
            </td>
        </tr>
    </table>

    <p style="margin:0;font-size:15px;">Regards,<br><strong style="color:#111827;">{{ $productName }} Team</strong></p>
@endsection
