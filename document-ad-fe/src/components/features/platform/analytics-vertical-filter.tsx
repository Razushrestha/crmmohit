"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export type AnalyticsIndustryOption = { key: string; label: string };

type Props = {
  industries: AnalyticsIndustryOption[];
  /** Keys that should appear checked (all registry keys when analytics includes every vertical). */
  selectedKeys: string[];
};

export function AnalyticsVerticalFilter({ industries, selectedKeys }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const allKeys = industries.map((i) => i.key);
  const selected = new Set(selectedKeys);

  function pushSelection(next: Set<string>) {
    if (next.size === 0) return;

    const sp = new URLSearchParams(searchParams.toString());
    const allSelected = next.size === allKeys.length && allKeys.every((k) => next.has(k));

    if (allSelected) {
      sp.delete("vertical");
    } else {
      sp.set("vertical", [...next].sort().join(","));
    }

    startTransition(() => {
      router.push(`${pathname}?${sp.toString()}`);
    });
  }

  function toggleKey(key: string) {
    const next = new Set(selected);
    if (next.has(key)) {
      if (next.size <= 1) return;
      next.delete(key);
    } else {
      next.add(key);
    }
    pushSelection(next);
  }

  return (
    <div
      className={`border-border bg-card rounded-lg border p-4 ${pending ? "opacity-70" : ""}`}
      aria-busy={pending}
    >
      <p className="text-sm font-medium">Businesses to include</p>
      <p className="text-muted-foreground mt-1 text-xs">
        Metrics only include tenants whose industry matches a registered business from Documents &amp;
        Categories. Leave all selected to include every registered business, or narrow the scope.
      </p>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {industries.map((row) => {
          const id = `analytics-vertical-${row.key}`;
          const checked = selected.has(row.key);
          return (
            <li key={row.key} className="flex items-center gap-2">
              <Checkbox
                id={id}
                checked={checked}
                onCheckedChange={() => toggleKey(row.key)}
              />
              <Label htmlFor={id} className="cursor-pointer text-sm font-normal">
                {row.label}{" "}
                <span className="text-muted-foreground font-mono text-xs">({row.key})</span>
              </Label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
