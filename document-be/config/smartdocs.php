<?php

return [

    'otp' => [
        'code_length' => (int) env('OTP_CODE_LENGTH', 6),
        'expiry_seconds' => (int) env('OTP_EXPIRY_SECONDS', 600),
        'max_attempts' => (int) env('OTP_MAX_ATTEMPTS', 5),
        'rate_limit' => [
            'window_seconds' => (int) env('OTP_RATE_LIMIT_WINDOW_SECONDS', 3600),
            'max_requests' => (int) env('OTP_RATE_LIMIT_MAX', 3),
        ],
    ],

    'uploads' => [
        'max_size_mb' => (int) env('UPLOAD_MAX_SIZE_MB', 20),
        'allowed_mime_types' => [
            'application/pdf',
            'image/jpeg',
            'image/png',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
        'presigned_url_expiry_seconds' => (int) env('S3_PRESIGNED_URL_EXPIRY_SECONDS', 900),
        'disk' => env('FILESYSTEM_DISK', 'r2'),
    ],

    'reminders' => [
        'default_cadence_days' => [2, 4, 6],
    ],

    'retention' => [
        'default_profile' => env('RETENTION_DEFAULT_PROFILE', 'standard'),
        'profiles' => [
            'short' => 30,
            'standard' => 365,
            'compliance' => 365 * 7,
        ],
    ],

    /**
     * Soft-deleted document requests and templates are purged (force-deleted) after
     * this many days, matching typical “recycle bin” retention. Optional env override.
     */
    'recycle_bin' => [
        'retention_days' => (int) env('RECYCLE_BIN_RETENTION_DAYS', 60),
    ],

    'twilio' => [
        'sid' => env('TWILIO_ACCOUNT_SID'),
        'token' => env('TWILIO_AUTH_TOKEN'),
        'from' => env('TWILIO_FROM_NUMBER'),
    ],

    /**
     * Platform (not org) SMS: login OTP, etc. Defaults to the Twilio env when
     * `default_driver` is `twilio`. Orgs pick the same drivers under Settings → channels.
     */
    'messaging' => [
        'default_driver' => env('SMARTDOCS_SMS_DRIVER', 'twilio'),
        'clicksend' => [
            'username' => env('CLICKSEND_USERNAME'),
            'api_key' => env('CLICKSEND_API_KEY'),
            'from' => env('CLICKSEND_FROM_NUMBER'),
        ],
        'telnyx' => [
            'api_key' => env('TELNYX_API_KEY'),
            'messaging_profile_id' => env('TELNYX_MESSAGING_PROFILE_ID'),
            'from' => env('TELNYX_FROM_NUMBER'),
        ],
        'plivo' => [
            'auth_id' => env('PLIVO_AUTH_ID'),
            'auth_token' => env('PLIVO_AUTH_TOKEN'),
            'from' => env('PLIVO_FROM_NUMBER'),
        ],
        'vonage' => [
            'api_key' => env('VONAGE_API_KEY', env('NEXMO_KEY')),
            'api_secret' => env('VONAGE_API_SECRET', env('NEXMO_SECRET')),
            'from' => env('VONAGE_FROM', env('NEXMO_FROM')),
        ],
        'messagebird' => [
            'access_key' => env('MESSAGEBIRD_ACCESS_KEY'),
            'from' => env('MESSAGEBIRD_FROM'),
        ],
        'sinch' => [
            'api_token' => env('SINCH_SMS_API_TOKEN'),
            'service_plan_id' => env('SINCH_SMS_SERVICE_PLAN_ID'),
            'from' => env('SINCH_SMS_FROM_NUMBER'),
            'api_host' => env('SINCH_SMS_API_HOST', 'us.sms.api.sinch.com'),
        ],
    ],

    'api' => [
        'default_page_size' => 20,
        'max_page_size' => 100,
    ],

    'tenancy' => [
        'enforce' => true,
    ],

    /**
     * Platform staff treated as “super admin”: full `App\Domain\Enums\AppPermission`
     * set for authorization (Gate) and a complete permission list in `/me`.
     * Comma-separated env; default is the seed demo account.
     */
    'platform' => [
        'super_admin_emails' => array_values(array_filter(array_map(
            'trim',
            explode(',', (string) env('PLATFORM_SUPER_ADMIN_EMAILS', 'platform@smartdocs.local'))
        ))),
    ],

    /**
     * User referral links: ?ref=CODE on the public marketing / signup page.
     * `frontend_base_url` should match the main customer-facing site (defaults to first FRONTEND_URLS).
     */
    'referral' => [
        'frontend_base_url' => env(
            'REFERRAL_FRONTEND_BASE_URL',
            explode(',', (string) env('FRONTEND_URLS', env('FRONTEND_URL', 'http://localhost:3000')))[0]
        ),
        'landing_path' => env('REFERRAL_LANDING_PATH', 'join'),
    ],

    /**
     * Broker tenant web app (document-fe). Used for primary-admin invitation links.
     */
    'tenant_app' => [
        'base_url' => rtrim(env(
            'TENANT_APP_BASE_URL',
            explode(',', (string) env('FRONTEND_URLS', env('FRONTEND_URL', 'http://localhost:3000')))[0]
        ), '/'),
    ],

    'tenant_invitation' => [
        'expiry_days' => (int) env('TENANT_ADMIN_INVITE_EXPIRY_DAYS', 7),
    ],
];
