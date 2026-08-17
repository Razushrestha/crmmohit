<?php

return [
    'enabled' => (bool) env('DOCUMENT_AI_ENABLED', true),
    'openai' => [
        'api_key' => env('OPENAI_API_KEY'),
        'model' => env('DOCUMENT_AI_OPENAI_MODEL', 'gpt-4o-mini'),
        'base_url' => env('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
        'timeout' => (int) env('DOCUMENT_AI_TIMEOUT_SECONDS', 45),
    ],
    'low_confidence_threshold' => (float) env('DOCUMENT_AI_LOW_CONFIDENCE_THRESHOLD', 0.70),
];
