"use client";

import { cn } from "@/lib/utils";

const FORMATS = [
  { value: "pdf", label: "PDF" },
  { value: "jpg", label: "JPG" },
  { value: "png", label: "PNG" },
  { value: "docx", label: "DOCX" },
  { value: "xlsx", label: "XLSX" },
] as const;

type Format = (typeof FORMATS)[number]["value"];

type Props = {
  value: readonly string[];
  onChange: (next: Format[]) => void;
};

/**
 * Multi-select pill-toggle for the accepted file formats on a template
 * document. Uses native `<button>` elements + `aria-pressed` so the
 * selection is announced correctly by assistive tech without relying on
 * a framework-level toggle group.
 */
export function FormatToggleGroup({ value, onChange }: Props) {
  const selected = new Set<string>(value);

  const toggle = (next: Format) => {
    const updated = new Set(selected);
    if (updated.has(next)) {
      // Don't allow the user to remove the final format — schema requires ≥1.
      if (updated.size === 1) return;
      updated.delete(next);
    } else {
      updated.add(next);
    }
    onChange(FORMATS.map((f) => f.value).filter((v) => updated.has(v)));
  };

  return (
    <div role="group" aria-label="Accepted formats" className="flex flex-wrap gap-2">
      {FORMATS.map((format) => {
        const active = selected.has(format.value);
        return (
          <button
            key={format.value}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(format.value)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              active
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground hover:bg-muted",
            )}
          >
            {format.label}
          </button>
        );
      })}
    </div>
  );
}
