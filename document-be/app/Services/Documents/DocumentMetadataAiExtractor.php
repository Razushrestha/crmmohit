<?php

namespace App\Services\Documents;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class DocumentMetadataAiExtractor
{
    public function extract(string $documentType, string $ocrText): array
    {
        $apiKey = (string) config('document-ai.openai.api_key');
        if ($apiKey === '') {
            return $this->heuristicFallback($ocrText);
        }

        $response = Http::timeout((int) config('document-ai.openai.timeout', 45))
            ->withToken($apiKey)
            ->post(rtrim((string) config('document-ai.openai.base_url'), '/').'/chat/completions', [
                'model' => (string) config('document-ai.openai.model', 'gpt-4o-mini'),
                'response_format' => ['type' => 'json_object'],
                'messages' => [
                    [
                        'role' => 'system',
                        'content' => 'Extract fields from OCR text into JSON with keys: fields(object), confidence(object 0..1), overall_confidence(number 0..1).',
                    ],
                    [
                        'role' => 'user',
                        'content' => "document_type: {$documentType}\n\nocr_text:\n{$ocrText}",
                    ],
                ],
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('AI extraction failed: '.$response->status());
        }

        $content = data_get($response->json(), 'choices.0.message.content');
        if (! is_string($content) || trim($content) === '') {
            throw new RuntimeException('AI extraction returned empty response.');
        }

        $parsed = json_decode($content, true);
        if (! is_array($parsed)) {
            throw new RuntimeException('AI extraction returned invalid JSON.');
        }

        return [
            'fields' => is_array($parsed['fields'] ?? null) ? $parsed['fields'] : [],
            'confidence' => is_array($parsed['confidence'] ?? null) ? $parsed['confidence'] : [],
            'overall_confidence' => (float) ($parsed['overall_confidence'] ?? 0),
            'provider' => 'openai',
        ];
    }

    private function heuristicFallback(string $text): array
    {
        $normalized = preg_replace('/\s+/', ' ', $text) ?? $text;
        $datePattern = '/\b(20\d{2}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})\b/';
        preg_match_all($datePattern, $normalized, $dates);

        $name = null;
        if (preg_match('/name[:\s]+([a-z][a-z \'-]{2,60})/i', $normalized, $m)) {
            $name = Str::of(trim($m[1]))->title()->value();
        }

        $employer = null;
        if (preg_match('/employer[:\s]+([a-z0-9 &\'.-]{2,80})/i', $normalized, $m)) {
            $employer = trim($m[1]);
        }

        $fields = array_filter([
            'full_name' => $name,
            'employer' => $employer,
            'issue_date' => $dates[1][0] ?? null,
            'expiry_date' => $dates[1][1] ?? null,
        ], fn ($v) => $v !== null && $v !== '');

        $confidence = [];
        foreach ($fields as $key => $value) {
            $confidence[$key] = is_string($value) && strlen($value) > 4 ? 0.72 : 0.55;
        }

        $overall = count($confidence) > 0 ? array_sum($confidence) / count($confidence) : 0.0;

        return [
            'fields' => $fields,
            'confidence' => $confidence,
            'overall_confidence' => $overall,
            'provider' => 'heuristic',
        ];
    }
}
