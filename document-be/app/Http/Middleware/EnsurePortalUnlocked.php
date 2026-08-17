<?php

namespace App\Http\Middleware;

use App\Models\DocumentRequest;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

/**
 * After {@see EnsurePortalAccess} (HMAC), require OTP + legal consent
 * before upload/download and before returning full request payload in some cases
 * (see {@see \App\Http\Controllers\Portal\PortalRequestController}).
 */
class EnsurePortalUnlocked
{
    public function handle(Request $request, Closure $next): SymfonyResponse
    {
        $dr = $request->attributes->get('portalRequest');
        if (! $dr instanceof DocumentRequest) {
            return response()->json([
                'data' => null,
                'meta' => null,
                'error' => [
                    'code' => 'portal_unauthorized',
                    'message' => 'Invalid portal request.',
                    'details' => null,
                ],
            ], Response::HTTP_UNAUTHORIZED);
        }

        $staffPreview = (bool) $request->attributes->get('portalTokenIsStaff', false);

        if ($staffPreview) {
            if (! $request->isMethod('GET')) {
                return response()->json([
                    'data' => null,
                    'meta' => null,
                    'error' => [
                        'code' => 'portal_staff_preview_read_only',
                        'message' => 'Broker preview links are read-only. Clients can upload and comment after they verify and consent.',
                        'details' => null,
                    ],
                ], Response::HTTP_FORBIDDEN);
            }

            return $next($request);
        }

        if (! $dr->portalUnlocked()) {
            return response()->json([
                'data' => null,
                'meta' => null,
                'error' => [
                    'code' => 'portal_access_incomplete',
                    'message' => 'Complete identity verification and consent before using this feature.',
                    'details' => [
                        'next_step' => $dr->portalNextStep(),
                    ],
                ],
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
