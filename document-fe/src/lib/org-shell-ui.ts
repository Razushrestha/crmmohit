import * as React from "react";

import { TWEAKS_CHANGE_EVENT, TWEAKS_STORAGE_KEY } from "@/lib/branding";
import { cn } from "@/lib/utils";

export type OrgSidebarProductVariant = "inset" | "floating" | "minimal";
export type OrgSidebarStyle = "plain" | "colored" | "gradient";

/** shadcn sidebar `variant` (product "minimal" maps to default chrome). */
export function mapProductSidebarVariantToShadcn(
  v: OrgSidebarProductVariant,
): "sidebar" | "floating" | "inset" {
  if (v === "minimal") return "sidebar";
  return v;
}

const SIDEBAR_STYLE_INNER: Record<
  OrgSidebarStyle,
  string
> = {
  plain: "",
  colored: "[&_[data-slot=sidebar-inner]]:bg-primary/10",
  gradient:
    "[&_[data-slot=sidebar-inner]]:bg-gradient-to-b [&_[data-slot=sidebar-inner]]:from-primary/25 [&_[data-slot=sidebar-inner]]:to-sidebar",
};

export function sidebarStyleInnerClassName(style: OrgSidebarStyle | undefined) {
  if (!style) return "";
  return cn(SIDEBAR_STYLE_INNER[style] ?? "");
}

type ShellTweaks = {
  sidebarVariant?: OrgSidebarProductVariant;
  sidebarStyle?: OrgSidebarStyle;
};

function readShellTweaksFromStorage(): ShellTweaks {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TWEAKS_STORAGE_KEY);
    if (!raw) return {};
    const p = JSON.parse(raw) as Record<string, unknown>;
    return {
      sidebarVariant:
        p.sidebarVariant === "inset" ||
        p.sidebarVariant === "floating" ||
        p.sidebarVariant === "minimal"
          ? p.sidebarVariant
          : undefined,
      sidebarStyle:
        p.sidebarStyle === "plain" ||
        p.sidebarStyle === "colored" ||
        p.sidebarStyle === "gradient"
          ? p.sidebarStyle
          : undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Re-reads `smartdocs:tweaks` when the Brand / Tweaks save path updates localStorage.
 * Used to live-preview sidebar options before navigation or a full /me refetch.
 */
export function useOrgShellTweaks(): ShellTweaks {
  const [tweaks, setTweaks] = React.useState<ShellTweaks>(() =>
    readShellTweaksFromStorage(),
  );
  React.useEffect(() => {
    const onChange = () => {
      setTweaks(readShellTweaksFromStorage());
    };
    window.addEventListener(TWEAKS_CHANGE_EVENT, onChange);
    onChange();
    return () => {
      window.removeEventListener(TWEAKS_CHANGE_EVENT, onChange);
    };
  }, []);
  return tweaks;
}

export function mergeOrgUi(
  fromSession:
    | {
        sidebar_variant: OrgSidebarProductVariant;
        sidebar_style: OrgSidebarStyle;
      }
    | null
    | undefined,
  fromStorage: ShellTweaks,
) {
  return {
    variant:
      fromStorage.sidebarVariant ??
      fromSession?.sidebar_variant ??
      ("inset" as const),
    style: fromStorage.sidebarStyle ?? fromSession?.sidebar_style ?? ("plain" as const),
  };
}
