<?php

/*
|--------------------------------------------------------------------------
| Cross-Origin Resource Sharing (CORS) Configuration
|--------------------------------------------------------------------------
|
| Allowed origins are taken from the comma-separated FRONTEND_URLS env
| with a sensible dev default. Keep this list tight — every extra origin
| is an extra attack surface. See docs/rules/backend/03-security-audit.md.
|
*/

$origins = array_values(array_filter(array_map(
    'trim',
    explode(',', (string) env('FRONTEND_URLS', env('FRONTEND_URL', 'http://127.0.0.1:3000,http://localhost:3000'))),
)));

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie', 'up'],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    'allowed_origins' => $origins,

    'allowed_origins_patterns' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('FRONTEND_ORIGIN_PATTERNS', '')),
    ))),

    'allowed_headers' => [
        'Accept',
        'Authorization',
        'Content-Type',
        'Origin',
        'X-Requested-With',
        'X-XSRF-TOKEN',
    ],

    'exposed_headers' => ['Retry-After'],

    'max_age' => 600,

    // BFF design keeps the bearer on the server. We do NOT rely on cookies
    // crossing origins, so credentials stay off by default. Flip to true
    // only if you intentionally move to cookie-based auth for a direct
    // browser↔Laravel call path.
    'supports_credentials' => false,

];
