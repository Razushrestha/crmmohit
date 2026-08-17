<?php

namespace App\Support\Templates;

/**
 * Resolves which day-offsets (after {@see DocumentRequest::$sent_at}) are used
 * for portal reminder emails — either the template's JSON column or the
 * platform default from {@see config('portal.default_reminders')}.
 */
final class ReminderSchedule
{
    /**
     * @param  array<int, int>|null  $stored
     * @return list<int>
     */
    public static function effective(?array $stored): array
    {
        if (is_array($stored) && $stored !== []) {
            return array_values(array_map('intval', $stored));
        }

        return array_values(
            array_map('intval', (array) config('portal.default_reminders', [])),
        );
    }

    /**
     * @param  array<int, int>|null  $stored
     */
    public static function usesDefault(?array $stored): bool
    {
        return $stored === null || $stored === [];
    }

    /**
     * @param  array<int, string>|null  $stored
     * @return list<string>
     */
    public static function effectiveChannels(?array $stored): array
    {
        $raw = is_array($stored) && $stored !== []
            ? $stored
            : (array) config('portal.default_reminder_channels', ['email']);

        $allowed = ['email', 'sms'];
        $clean = array_values(array_unique(array_filter(array_map(
            static fn ($v): string => strtolower((string) $v),
            $raw
        ), static fn ($v): bool => in_array($v, $allowed, true))));

        return $clean !== [] ? $clean : ['email'];
    }

    /**
     * @param  array<int, string>|null  $stored
     */
    public static function usesDefaultChannels(?array $stored): bool
    {
        return $stored === null || $stored === [];
    }
}
