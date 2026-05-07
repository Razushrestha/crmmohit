<?php

namespace App\Support\Http;

use Closure;

/**
 * Runs work after the HTTP response has been sent to the client. This keeps
 * P95 API latency down when the queue driver is <code>sync</code> and mail/SMS
 * or other I/O would otherwise block the request.
 */
final class DeferAfterResponse
{
    public static function dispatch(Closure $callback)
    {
        return dispatch($callback)->afterResponse();
    }
}
