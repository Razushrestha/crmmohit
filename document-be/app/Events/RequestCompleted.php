<?php

namespace App\Events;

use App\Models\DocumentRequest;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class RequestCompleted
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(public DocumentRequest $request) {}
}
