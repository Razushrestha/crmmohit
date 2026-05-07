/** Spatie role names for platform staff (must match `UserRole` in Laravel). */
export const PLATFORM_STAFF_ROLE_OPTIONS: readonly { value: string; label: string }[] =
  [
    { value: "system_operator", label: "System operator" },
    { value: "platform_viewer", label: "Platform viewer" },
    { value: "platform_auditor", label: "Platform auditor" },
  ] as const;

export const ORG_RETENTION_OPTIONS = [
  { value: "standard", label: "Standard" },
  { value: "strict", label: "Strict" },
  { value: "extended", label: "Extended" },
] as const;
