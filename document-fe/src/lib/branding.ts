export const TWEAKS_STORAGE_KEY = "smartdocs:tweaks";
export const TWEAKS_CHANGE_EVENT = "smartdocs:tweaks-changed";

export type BrandSettings = {
  brandName: string;
  brandColor: string;
  brandLogoDataUrl: string | null;
};

export const DEFAULT_BRAND_SETTINGS: BrandSettings = {
  brandName: "SmartDocs",
  brandColor: "#2563eb",
  brandLogoDataUrl: null,
};

export function isValidHexColor(value: string): boolean {
  return /^#(?:[0-9a-fA-F]{3}){1,2}$/.test(value.trim());
}

export function readBrandSettingsFromStorage(): BrandSettings {
  if (typeof window === "undefined") return DEFAULT_BRAND_SETTINGS;
  try {
    const raw = window.localStorage.getItem(TWEAKS_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<{
      brandName: unknown;
      brandColor: unknown;
      brandLogoDataUrl: unknown;
    }>;

    const brandName =
      typeof parsed.brandName === "string" && parsed.brandName.trim().length > 0
        ? parsed.brandName.trim()
        : DEFAULT_BRAND_SETTINGS.brandName;
    const brandColor =
      typeof parsed.brandColor === "string" && isValidHexColor(parsed.brandColor)
        ? parsed.brandColor
        : DEFAULT_BRAND_SETTINGS.brandColor;
    const brandLogoDataUrl =
      typeof parsed.brandLogoDataUrl === "string" && parsed.brandLogoDataUrl.length > 0
        ? parsed.brandLogoDataUrl
        : null;

    return { brandName, brandColor, brandLogoDataUrl };
  } catch {
    return DEFAULT_BRAND_SETTINGS;
  }
}
