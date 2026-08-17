"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

const EMPTY_SUBSCRIBE = () => () => {};

/**
 * Small icon-only theme toggle for the app header.
 *
 * The component renders a deterministic server-snapshot (the light-mode
 * icon + a neutral label) and only resolves the real theme after client
 * hydration. We use `useSyncExternalStore` — React 19's canonical hook
 * for SSR-safe client detection — instead of an empty `useEffect` that
 * would trip the `react-hooks/set-state-in-effect` lint.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  const mounted = React.useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false,
  );

  const isDark = mounted && resolvedTheme === "dark";
  const nextMode = isDark ? "light" : "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={mounted ? `Switch to ${nextMode} mode` : "Toggle theme"}
      onClick={() => setTheme(nextMode)}
      className="text-muted-foreground hover:text-foreground"
    >
      <Sun className="h-4 w-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" aria-hidden />
      <Moon className="absolute h-4 w-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" aria-hidden />
    </Button>
  );
}
