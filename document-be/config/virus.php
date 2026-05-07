<?php

return [
    /*
     * | no-op: Mark uploads clean immediately (dev / tests).
     * | cli:   Run the `clamscan` binary on a temp file (set VIRUS_SCAN_CLAMSCAN_PATH).
     */
    'driver' => env('VIRUS_SCAN_DRIVER', 'no-op'),

    'clamscan' => [
        'path' => env('VIRUS_SCAN_CLAMSCAN_PATH', 'clamscan'),
    ],
];
