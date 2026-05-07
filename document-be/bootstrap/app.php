<?php

use App\Http\Middleware\EnsurePortalAccess;
use App\Http\Middleware\EnsurePortalUnlocked;
use App\Http\Middleware\SetRequestAccessContext;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        apiPrefix: 'api',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'tenant.context' => SetRequestAccessContext::class,
            'portal.access' => EnsurePortalAccess::class,
            'portal.unlocked' => EnsurePortalUnlocked::class,
        ]);

        // This is a pure API backend — there is no `login` route to redirect
        // unauthenticated guests to. Returning null here prevents Laravel's
        // default `Authenticate` middleware from crashing with a
        // RouteNotFoundException when it tries to resolve `route('login')`,
        // and lets our AuthenticationException renderer emit a clean 401.
        $middleware->redirectGuestsTo(static fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn ($request) => $request->is('api/*') || $request->expectsJson());

        $exceptions->render(function (AuthenticationException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'data' => null,
                    'meta' => null,
                    'error' => [
                        'code' => 'unauthenticated',
                        'message' => $e->getMessage() ?: 'Unauthenticated.',
                        'details' => null,
                    ],
                ], 401);
            }

            return null;
        });

        $exceptions->render(function (AuthorizationException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'data' => null,
                    'meta' => null,
                    'error' => [
                        'code' => 'forbidden',
                        'message' => $e->getMessage() ?: 'Forbidden.',
                        'details' => null,
                    ],
                ], 403);
            }

            return null;
        });

        $exceptions->render(function (ValidationException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'data' => null,
                    'meta' => null,
                    'error' => [
                        'code' => 'validation_failed',
                        'message' => 'The given data was invalid.',
                        'details' => [
                            'errors' => $e->errors(),
                        ],
                    ],
                ], 422);
            }

            return null;
        });

        $exceptions->render(function (ThrottleRequestsException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                $retryAfter = (int) ($e->getHeaders()['Retry-After'] ?? 0);

                return response()->json([
                    'data' => null,
                    'meta' => null,
                    'error' => [
                        'code' => 'rate_limited',
                        'message' => 'Too many requests. Please try again shortly.',
                        'details' => [
                            'retry_after_seconds' => $retryAfter,
                        ],
                    ],
                ], 429, $e->getHeaders());
            }

            return null;
        });

        $exceptions->render(function (NotFoundHttpException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'data' => null,
                    'meta' => null,
                    'error' => [
                        'code' => 'not_found',
                        'message' => 'Resource not found.',
                        'details' => null,
                    ],
                ], 404);
            }

            return null;
        });
    })->create();
