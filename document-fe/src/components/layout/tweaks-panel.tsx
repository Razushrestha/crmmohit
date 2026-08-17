"use client";

import * as React from "react";
import { Settings2 } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useSidebar } from "@/components/ui/sidebar";
import {
  DEFAULT_BRAND_SETTINGS,
  isValidHexColor,
  TWEAKS_CHANGE_EVENT,
  TWEAKS_STORAGE_KEY,
} from "@/lib/branding";
import type {
  OrgSidebarProductVariant,
  OrgSidebarStyle,
} from "@/lib/org-shell-ui";

type DensityKey = "compact" | "comfortable" | "spacious";
type StartScreenKey = "dashboard" | "requests" | "templates" | "analytics";

type TweaksState = {
  brandName: string;
  brandColor: string;
  brandLogoDataUrl: string | null;
  density: DensityKey;
  startScreen: StartScreenKey;
  /** Set from Brand → Theme; preserved when editing density here. */
  sidebarVariant?: OrgSidebarProductVariant;
  sidebarStyle?: OrgSidebarStyle;
};

const START_SCREEN_COOKIE = "start_screen";
const START_SCREEN_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const DENSITY_ATTR = "data-density";

const DEFAULTS: TweaksState = {
  brandName: DEFAULT_BRAND_SETTINGS.brandName,
  brandColor: DEFAULT_BRAND_SETTINGS.brandColor,
  brandLogoDataUrl: DEFAULT_BRAND_SETTINGS.brandLogoDataUrl,
  density: "comfortable",
  startScreen: "dashboard",
};

function applyBrandColor(colorHex: string) {
  if (!isValidHexColor(colorHex)) return;
  const root = document.documentElement;
  root.style.setProperty("--primary", colorHex);
  root.style.setProperty("--ring", colorHex);
  root.style.setProperty("--sidebar-primary", colorHex);
}

function applyDensity(density: DensityKey) {
  document.documentElement.setAttribute(DENSITY_ATTR, density);
}

function setStartScreenCookie(value: StartScreenKey) {
  document.cookie = `${START_SCREEN_COOKIE}=${value}; path=/; max-age=${START_SCREEN_COOKIE_MAX_AGE}`;
}

function readStoredTweaks(): TweaksState {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(TWEAKS_STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<TweaksState>;
    return {
      brandName:
        typeof parsed.brandName === "string" && parsed.brandName.trim().length > 0
          ? parsed.brandName
          : DEFAULTS.brandName,
      brandColor:
        typeof parsed.brandColor === "string" && isValidHexColor(parsed.brandColor)
          ? parsed.brandColor
          : DEFAULTS.brandColor,
      brandLogoDataUrl:
        typeof parsed.brandLogoDataUrl === "string" && parsed.brandLogoDataUrl.length > 0
          ? parsed.brandLogoDataUrl
          : DEFAULTS.brandLogoDataUrl,
      density:
        parsed.density === "compact" || parsed.density === "comfortable" || parsed.density === "spacious"
          ? parsed.density
          : DEFAULTS.density,
      startScreen:
        parsed.startScreen === "dashboard"
        || parsed.startScreen === "requests"
        || parsed.startScreen === "templates"
        || parsed.startScreen === "analytics"
          ? parsed.startScreen
          : DEFAULTS.startScreen,
      sidebarVariant:
        parsed.sidebarVariant === "inset" ||
        parsed.sidebarVariant === "floating" ||
        parsed.sidebarVariant === "minimal"
          ? parsed.sidebarVariant
          : undefined,
      sidebarStyle:
        parsed.sidebarStyle === "plain" ||
        parsed.sidebarStyle === "colored" ||
        parsed.sidebarStyle === "gradient"
          ? parsed.sidebarStyle
          : undefined,
    };
  } catch {
    return DEFAULTS;
  }
}

export function TweaksPanel() {
  const { resolvedTheme, setTheme } = useTheme();
  const { open, setOpen } = useSidebar();
  const [state, setState] = React.useState<TweaksState>(DEFAULTS);

  React.useEffect(() => {
    const initial = readStoredTweaks();
    setState(initial);
    applyBrandColor(initial.brandColor);
    applyDensity(initial.density);
    setStartScreenCookie(initial.startScreen);
  }, []);

  React.useEffect(() => {
    window.localStorage.setItem(TWEAKS_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event(TWEAKS_CHANGE_EVENT));
    applyBrandColor(state.brandColor);
    applyDensity(state.density);
    setStartScreenCookie(state.startScreen);
  }, [state]);

  const isDark = resolvedTheme === "dark";
  const collapsed = !open;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open tweaks">
          <Settings2 className="size-4" aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-3xl">Tweaks</DialogTitle>
        </DialogHeader>

        <div className="space-y-7 py-1">
          <section className="space-y-3">
            <label className="text-3xl font-medium">Customize</label>
            <div className="space-y-3 rounded-xl border p-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Brand name</label>
                <Input
                  value={state.brandName}
                  maxLength={80}
                  onChange={(event) =>
                    setState((prev) => ({ ...prev, brandName: event.target.value }))
                  }
                  placeholder="Enter brand name"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Brand color (hex)</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={state.brandColor}
                    onChange={(event) => {
                      const next = event.target.value.trim();
                      setState((prev) => ({
                        ...prev,
                        brandColor: next.startsWith("#") ? next : `#${next}`,
                      }));
                    }}
                    placeholder="#22c55e"
                  />
                  <span
                    className="h-9 w-10 shrink-0 rounded-md border"
                    style={{
                      background: isValidHexColor(state.brandColor)
                        ? state.brandColor
                        : DEFAULTS.brandColor,
                    }}
                    aria-label="Brand color preview"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Brand logo</label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const result = typeof reader.result === "string" ? reader.result : null;
                        if (!result) return;
                        setState((prev) => ({ ...prev, brandLogoDataUrl: result }));
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                  {state.brandLogoDataUrl ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setState((prev) => ({ ...prev, brandLogoDataUrl: null }))
                      }
                    >
                      Remove logo
                    </Button>
                  ) : null}
                </div>
                {state.brandLogoDataUrl ? (
                  <img
                    src={state.brandLogoDataUrl}
                    alt="Brand logo preview"
                    className="mt-1 h-12 rounded-md border bg-white p-1"
                  />
                ) : null}
              </div>
            </div>
          </section>

          <section className="flex items-center justify-between gap-4">
            <label className="text-3xl font-medium">Dark Mode</label>
            <Switch
              checked={isDark}
              onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
              aria-label="Toggle dark mode"
            />
          </section>

          <section className="flex items-center justify-between gap-4">
            <label className="text-3xl font-medium">Collapse Sidebar</label>
            <Switch
              checked={collapsed}
              onCheckedChange={(checked) => setOpen(!checked)}
              aria-label="Toggle sidebar collapse"
            />
          </section>

          <section className="space-y-3">
            <label className="text-3xl font-medium">Density</label>
            <div className="bg-muted flex rounded-2xl p-1">
              {(["compact", "comfortable", "spacious"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, density: value }))}
                  className={`flex-1 rounded-xl px-4 py-2 text-xl capitalize transition ${
                    state.density === value
                      ? "bg-background shadow-sm"
                      : "text-muted-foreground"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <label className="text-3xl font-medium">Start Screen</label>
            <Select
              value={state.startScreen}
              onValueChange={(value) =>
                setState((prev) => ({ ...prev, startScreen: value as StartScreenKey }))
              }
            >
              <SelectTrigger className="h-12 w-full rounded-xl text-2xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dashboard">dashboard</SelectItem>
                <SelectItem value="requests">requests</SelectItem>
                <SelectItem value="templates">templates</SelectItem>
                <SelectItem value="analytics">analytics</SelectItem>
              </SelectContent>
            </Select>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
