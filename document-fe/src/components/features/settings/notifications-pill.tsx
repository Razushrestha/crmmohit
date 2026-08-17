import type { LucideIcon } from "lucide-react";
import { Bell } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  icon?: LucideIcon;
  label?: string;
};

/**
 * Pill label matching Settings hub / Notifications section branding (bell + bold title).
 */
export function NotificationsPill({
  className,
  icon: Icon = Bell,
  label = "Notifications",
}: Props) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2.5 rounded-full border border-violet-200/90 bg-white px-4 py-2.5 shadow-sm",
        className,
      )}
    >
      <Icon className="text-foreground size-[18px] shrink-0 stroke-[2]" aria-hidden />
      <span className="text-foreground text-base font-bold tracking-tight">{label}</span>
    </div>
  );
}
