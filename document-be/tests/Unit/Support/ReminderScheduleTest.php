<?php

namespace Tests\Unit\Support;

use App\Support\Templates\ReminderSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReminderScheduleTest extends TestCase
{
    use RefreshDatabase;

    public function test_uses_default_when_stored_is_null(): void
    {
        $this->assertTrue(ReminderSchedule::usesDefault(null));
        $this->assertTrue(ReminderSchedule::usesDefault([]));
        $this->assertCount(3, ReminderSchedule::effective(null));
    }

    public function test_effective_returns_stored_non_empty_array(): void
    {
        $this->assertFalse(ReminderSchedule::usesDefault([2, 4, 6]));
        $this->assertSame([2, 4, 6], ReminderSchedule::effective([2, 4, 6]));
    }
}
