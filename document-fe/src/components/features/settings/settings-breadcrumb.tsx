import Link from "next/link";
import { ChevronRight } from "lucide-react";

export type SettingsBreadcrumbItem = {
  label: string;
  href?: string;
};

type Props = {
  items: readonly SettingsBreadcrumbItem[];
};

/**
 * Breadcrumb: Settings &gt; Current section, for nested settings routes.
 */
export function SettingsBreadcrumb({ items }: Props) {
  return (
    <nav
      className="text-muted-foreground flex flex-wrap items-center gap-1 text-sm"
      aria-label="Breadcrumb"
    >
      {items.map((item, i) => (
        <span key={item.label} className="flex items-center gap-1">
          {i > 0 ? (
            <ChevronRight
              className="size-3.5 shrink-0 opacity-60"
              aria-hidden
            />
          ) : null}
          {item.href != null && item.href !== "" ? (
            <Link
              href={item.href}
              className="hover:text-foreground text-foreground/90 transition-colors hover:underline"
            >
              {item.label}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
