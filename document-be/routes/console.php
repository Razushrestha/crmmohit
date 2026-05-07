<?php

use App\Jobs\DispatchOverdueRequestNotifications;
use App\Jobs\DispatchPortalReminders;
use App\Console\Commands\ApplyRequestRetention;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
 * Portal reminders — runs once a day at 9am local. The job is idempotent
 * (see DispatchPortalReminders) so running it multiple times per day is
 * safe; we throttle to once/day so applicants never get bursts.
 */
Schedule::job(new DispatchPortalReminders)
    ->dailyAt('09:00')
    ->name('portal.reminders.daily')
    ->onOneServer()
    ->withoutOverlapping();

Schedule::job(new DispatchOverdueRequestNotifications)
    ->hourly()
    ->name('workspace.notifications.overdue_requests')
    ->onOneServer()
    ->withoutOverlapping();

Schedule::command('recycle:purge')
    ->dailyAt('03:15')
    ->name('recycle.purge')
    ->onOneServer()
    ->withoutOverlapping();

Schedule::command(ApplyRequestRetention::class)
    ->dailyAt('03:35')
    ->name('requests.apply_retention')
    ->onOneServer()
    ->withoutOverlapping();
