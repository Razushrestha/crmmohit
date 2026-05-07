/**
 * Display-only copy of `config/portal.php` → `default_reminders`.
 * When a template has no custom `reminder_schedule`, the backend uses these
 * day offsets (after the request is sent to the applicant). If you change
 * the server default, update this list so the template editor hint matches.
 */
export const PORTAL_DEFAULT_REMINDER_DAYS: readonly number[] = [3, 7, 10];
