<?php

namespace App\Events;

use App\Domain\Requests\Transitions\MarkSent;
use App\Models\DocumentRequest;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Fired from {@see MarkSent::mutate()}
 * immediately after the state flips to `Sent`. Downstream listeners
 * dispatch mail / SMS / integrations asynchronously.
 */
class RequestSent
{
    use Dispatchable;

    public function __construct(public readonly DocumentRequest $request) {}
}
