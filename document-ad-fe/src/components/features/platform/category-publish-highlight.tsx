"use client";

import { type ReactNode, useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  emphasize: boolean;
  rowId: string;
  className?: string;
};

/**
 * Scroll + CSS glow when a category was just saved with Publish on (templates panel).
 */
export function CategoryPublishHighlight({
  children,
  emphasize,
  rowId,
  className,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!emphasize) return;
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [emphasize]);

  return (
    <div
      ref={rootRef}
      id={rowId}
      className={cn(
        "space-y-2 rounded-md border px-3 py-3 transition-[box-shadow] duration-700 ease-out",
        emphasize && "smartdocs-category-publish-glow",
        className,
      )}
    >
      {children}
    </div>
  );
}
