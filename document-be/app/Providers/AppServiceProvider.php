<?php

namespace App\Providers;

use App\Contracts\VirusScan\VirusScanner;
use App\Domain\Enums\AppPermission;
use App\Models\DocumentRequest;
use App\Models\User;
use App\Events\DocumentRejected;
use App\Events\RequestCompleted;
use App\Events\RequestSent;
use App\Events\SupportTicketCompleted;
use App\Events\SupportTicketRepliedByPlatform;
use App\Listeners\SendDocumentRejectedMail;
use App\Listeners\SendRequestCompletedMail;
use App\Listeners\SendRequestInvitationMail;
use App\Listeners\SendRequestInvitationSms;
use App\Listeners\SendSupportTicketCompletedMail;
use App\Listeners\SendSupportTicketReplyMail;
use App\Services\Otp\Storage\OtpStore;
use App\Services\Otp\Storage\RedisOtpStore;
use App\Services\Portal\PortalTokenService;
use App\Services\VirusScan\ClamscanVirusScanner;
use App\Services\VirusScan\NoOpVirusScanner;
use App\Support\Access\RequestAccessContext;
use App\Support\Tenancy\TenantContext;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(TenantContext::class, fn () => new TenantContext);
        $this->app->scoped(RequestAccessContext::class, fn () => new RequestAccessContext);
        $this->app->singleton(OtpStore::class, RedisOtpStore::class);

        $this->app->singleton(PortalTokenService::class, function ($app) {
            return new PortalTokenService((string) $app['config']->get('app.key'));
        });

        $this->app->bind(VirusScanner::class, function ($app) {
            return $app['config']->get('virus.driver', 'no-op') === 'cli'
                ? $app->make(ClamscanVirusScanner::class)
                : $app->make(NoOpVirusScanner::class);
        });
    }

    public function boot(): void
    {
        Date::use(CarbonImmutable::class);
        $this->validateSecurityConfig();

        Route::bind('platformUser', static function (string $value): User {
            return User::query()
                ->where('uuid', $value)
                ->where('is_platform', true)
                ->firstOrFail();
        });

        Route::bind('member', static function (string $value): User {
            return User::query()
                ->where('uuid', $value)
                ->where('is_platform', false)
                ->firstOrFail();
        });

        /**
         * Applicant portal URLs include `{request}` while the applicant may still
         * have an unrelated tenant broker session cookie. The organization global
         * scope would otherwise hide cross-org rows during substitution → 404 on
         * upload-url / comments. Tenant `/requests/{request}` routes stay scoped.
         */
        Route::bind('request', static function (string $value, \Illuminate\Routing\Route $route): DocumentRequest {
            $query = DocumentRequest::query()->where('uuid', $value);

            $middleware = $route->gatherMiddleware();
            $isPortalRoute =
                in_array('portal.access', $middleware, true)
                || str_contains($route->uri(), 'portal/requests');

            if ($isPortalRoute) {
                return $query->withoutGlobalScope('organization')->firstOrFail();
            }

            return $query->firstOrFail();
        });

        Gate::before(function ($user, string $ability, ?array $arguments = null) {
            if (! $user instanceof User) {
                return null;
            }
            if (! $user->isPlatformSuperAdmin()) {
                return null;
            }
            if (in_array($ability, AppPermission::values(), true)) {
                Log::warning('platform_super_admin_permission_bypass', [
                    'ability' => $ability,
                    'user_id' => $user->id,
                    'user_uuid' => $user->uuid,
                    'user_email' => $user->email,
                    'path' => request()?->path(),
                    'method' => request()?->method(),
                ]);
                return true;
            }

            return null;
        });

        $this->configureRateLimiters();
        $this->configureEvents();
    }

    private function configureEvents(): void
    {
        Event::listen(RequestSent::class, SendRequestInvitationMail::class);
        Event::listen(RequestSent::class, SendRequestInvitationSms::class);
        Event::listen(DocumentRejected::class, SendDocumentRejectedMail::class);
        Event::listen(RequestCompleted::class, SendRequestCompletedMail::class);
        Event::listen(SupportTicketCompleted::class, SendSupportTicketCompletedMail::class);
        Event::listen(SupportTicketRepliedByPlatform::class, SendSupportTicketReplyMail::class);
    }

    private function configureRateLimiters(): void
    {
        RateLimiter::for('auth-login', function (Request $request): Limit {
            // Local/testing: generous cap so normal dev (retries, hot reload, multi-tab)
            // does not trip throttle. Production stays tight unless overridden via env.
            $maxPerMinute = match (true) {
                app()->environment(['local', 'testing']) => max(
                    1,
                    (int) env('AUTH_LOGIN_RATE_LIMIT_PER_MINUTE', 180),
                ),
                default => max(1, (int) env('AUTH_LOGIN_RATE_LIMIT_PER_MINUTE', 10)),
            };

            return Limit::perMinute($maxPerMinute)->by($this->authLimiterKey($request, 'email'));
        });

        RateLimiter::for('otp-request', function (Request $request): Limit {
            return Limit::perMinute(5)->by($this->authLimiterKey($request, 'identifier'));
        });

        RateLimiter::for('otp-verify', function (Request $request): Limit {
            return Limit::perMinute(10)->by($this->authLimiterKey($request, 'identifier'));
        });
    }

    private function authLimiterKey(Request $request, string $field): string
    {
        $subject = strtolower(trim((string) $request->input($field, '')));

        return sha1($subject.'|'.$request->ip());
    }

    private function validateSecurityConfig(): void
    {
        if (! $this->app->environment('production')) {
            return;
        }

        $emails = array_map(
            static fn (string $email): string => strtolower(trim($email)),
            (array) config('smartdocs.platform.super_admin_emails', []),
        );
        $emails = array_values(array_filter($emails, static fn (string $email): bool => $email !== ''));

        if ($emails === []) {
            throw new \RuntimeException('PLATFORM_SUPER_ADMIN_EMAILS must include at least one email in production.');
        }

        if (in_array('platform@smartdocs.local', $emails, true)) {
            throw new \RuntimeException('PLATFORM_SUPER_ADMIN_EMAILS includes demo default in production; set real operator emails.');
        }
    }
}
