<?php

/*
 * Applicant portal configuration.
 *
 * The portal is a public (no-login) surface that applicants use to fulfil a
 * document request. Authentication is a stateless HMAC token bound to the
 * specific request + an expiry, signed with APP_KEY.
 */

return [

    /*
     * URL of the frontend portal. Emails use this as the base to build the
     * applicant-facing magic link (e.g. https://app.smartdocs.com/portal/{uuid}).
     */
    'url' => env('PORTAL_URL', explode(
        ',',
        (string) env(
            'FRONTEND_URLS',
            env('FRONTEND_URL', 'http://127.0.0.1:3000,http://localhost:3000'),
        ),
    )[0]),

    /*
     * How long a portal token is valid for (seconds). Default: 30 days. This
     * is longer than most web sessions because the applicant may take weeks
     * to gather all their documents.
     */
    'token_ttl' => (int) env('PORTAL_TOKEN_TTL', 60 * 60 * 24 * 30),

    /**
     * Short-lived HMAC token for brokers opening a read-only client portal preview
     * from the dashboard (no identity verification; uploads/mutations are blocked).
     */
    'staff_preview_token_ttl' => (int) env('PORTAL_STAFF_PREVIEW_TOKEN_TTL', 60 * 60 * 2),

    /**
     * Legal documents shown on the applicant portal consent step (hyperlinks).
     */
    'terms_url' => env('PORTAL_TERMS_URL', 'https://smartdocs.local/terms'),
    'privacy_url' => env('PORTAL_PRIVACY_URL', 'https://smartdocs.local/privacy'),

    /*
     * Default reminder schedule applied when a template hasn't specified one.
     * Day offsets relative to `sent_at`. The scheduler fires one reminder
     * per schedule entry per request.
     */
    'default_reminders' => [3, 7, 10],

    /*
     * Default channels for periodic reminders.
     * Allowed: email, sms
     */
    'default_reminder_channels' => ['email'],

    /**
     * When true and primary_applicant_phone is set, also SMS a short
     * portal link (Twilio; same creds as OTP SMS). Off by default.
     */
    'sms_on_request_sent' => (bool) env('PORTAL_SMS_ON_REQUEST_SENT', false),
];
