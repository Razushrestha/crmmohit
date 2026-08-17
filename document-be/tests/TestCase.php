<?php

namespace Tests;

use App\Services\Otp\OtpDispatcher;
use App\Services\Otp\Storage\ArrayOtpStore;
use App\Services\Otp\Storage\OtpStore;
use App\Services\Portal\Messaging\SmsTransport;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Tests\Support\RecordingOtpDispatcher;

abstract class TestCase extends BaseTestCase
{
    protected ArrayOtpStore $otpStore;

    protected RecordingOtpDispatcher $otpDispatcher;

    protected function setUp(): void
    {
        parent::setUp();

        $this->otpStore = new ArrayOtpStore;
        $this->app->instance(OtpStore::class, $this->otpStore);

        $this->otpDispatcher = new RecordingOtpDispatcher($this->app->make(SmsTransport::class));
        $this->app->instance(OtpDispatcher::class, $this->otpDispatcher);

        if ($this->shouldSeedRoles()) {
            $this->seed(RolesAndPermissionsSeeder::class);
        }
    }

    protected function shouldSeedRoles(): bool
    {
        return true;
    }
}
