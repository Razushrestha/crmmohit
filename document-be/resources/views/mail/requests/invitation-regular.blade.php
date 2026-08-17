@extends('mail.layouts.portal')

@section('title', 'Documents requested — ' . $templateName)

@section('preheader', 'Please log in to your secure portal to upload documents for '.$templateName.'.')

@section('content')
@php
    $orgLead = $organizationName !== '' ? $organizationName : 'Your team';
@endphp
    <p style="margin:0 0 16px 0;">Hi {{ $applicantName }},</p>
    <p style="margin:0 0 12px 0;">
        <strong>{{ $orgLead }}</strong> has requested documents for your <strong>{{ $templateName }}</strong> application.
    </p>
    <p style="margin:0 0 20px 0;">Please log in to your secure portal to review the requirements and upload the requested files.</p>

    <p style="margin:0 0 10px 0;font-size:15px;font-weight:700;color:#0a0a0a;">Requested documents:</p>
    @if(count($documentLineItems) > 0)
        <ul style="margin:0 0 24px 0;padding:0 0 0 1.4em;list-style:disc outside;list-style-type:disc;list-style-position:outside;font-size:15px;color:#0a0a0a;">
            @foreach($documentLineItems as $line)
                <li style="display:list-item;list-style:disc outside;list-style-type:disc;margin:0 0 8px 0;">{{ $line['name'] }}</li>
            @endforeach
        </ul>
    @else
        <p style="margin:0 0 24px 0;padding:12px 14px;border:1px dashed #d4d4d8;border-radius:8px;font-size:14px;color:#525252;">No document list was attached yet. You can use the link below to open your portal; your broker may add items shortly.</p>
    @endif

    <p style="margin:0 0 16px 0;">Use the button to open your secure document portal. This link is unique to you and should not be shared with anyone.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;">
        <tr>
            <td style="border-radius:10px;background-color:#2563eb;">
                <a href="{{ $magicLink }}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open secure document portal</a>
            </td>
        </tr>
    </table>

    <p style="margin:0 0 6px 0;font-size:12px;color:#737373;">If the button does not work, copy and paste this URL into your browser:</p>
    <p style="margin:0 0 20px 0;word-break:break-all;font-size:12px;font-family:ui-monospace,'Cascadia Code','Source Code Pro',Menlo,Consolas,monospace;color:#404040;">{{ $magicLink }}</p>

    @if($dueAt)
        <p style="margin:0 0 20px 0;">Please complete your submission by <strong style="color:#0a0a0a;">{{ $dueAt }}</strong>.</p>
    @endif

    <p style="margin:0 0 20px 0;">If you have any questions, contact your assigned consultant directly.</p>
    <p style="margin:0;font-size:15px;">Regards,<br><strong style="color:#0a0a0a;">{{ $productName }} Team</strong></p>
@endsection
