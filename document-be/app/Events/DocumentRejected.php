<?php

namespace App\Events;

use App\Models\Document;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Fired when a broker rejects a submitted document. Listeners notify the
 * applicant so they can upload a corrected version.
 */
class DocumentRejected
{
    use Dispatchable;

    public function __construct(public readonly Document $document) {}
}
