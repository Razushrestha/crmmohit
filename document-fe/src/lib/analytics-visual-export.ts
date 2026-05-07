/**
 * Visual Analytics export: rasterizes the live dashboard DOM (HTML/CSS/SVG)
 * into PDF or PPTX — same layout, gradients, and charts as on screen.
 * Uses html2canvas + jsPDF / pptxgenjs (no plain-text report fallback).
 */

function isAnalyticsExportIgnored(node: Element): boolean {
  return node instanceof HTMLElement && node.dataset.analyticsExportIgnore !== undefined;
}

function timestampSlug(): string {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
}

/** Modern CSS color spaces html2canvas cannot parse (Tailwind v4 / browsers often emit these). */
const MODERN_COLOR_FN_RE = /lab\(|oklch\(|lch\(|color\(display-p3|color-mix\(/i;

/**
 * Resolve any CSS color string (including lab/oklch) to rgb/rgba/hex via Canvas — browsers resolve these internally.
 */
function coerceColorToRgb(cssColor: string): string | null {
  const t = cssColor.trim();
  if (!t || t === "transparent") return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#000";
    ctx.fillStyle = t;
    const resolved = ctx.fillStyle as string;
    return typeof resolved === "string" ? resolved : null;
  } catch {
    return null;
  }
}

function scrubModernColorFunctions(cssValue: string): string {
  let v = cssValue;
  const wrappers = [
    /lab\([^()]*(?:\([^()]*\)[^()]*)*\)/gi,
    /oklch\([^()]*(?:\([^()]*\)[^()]*)*\)/gi,
    /lch\([^()]*(?:\([^()]*\)[^()]*)*\)/gi,
    /color\(display-p3[^)]*\)/gi,
  ];
  const FALLBACK = "rgb(148,163,184)";
  for (const re of wrappers) {
    v = v.replace(re, (chunk) => coerceColorToRgb(chunk) ?? FALLBACK);
  }
  v = v.replace(/color-mix\([^)]*\)/gi, (chunk) => coerceColorToRgb(chunk) ?? FALLBACK);
  return v;
}

const COLOR_PROPERTIES = [
  "color",
  "background-color",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "caret-color",
  "column-rule-color",
  "border-inline-start-color",
  "border-inline-end-color",
  "border-block-start-color",
  "border-block-end-color",
  "accent-color",
  "scrollbar-color",
] as const;

function zipWalk(orig: Element, clone: Element, fn: (o: Element, c: Element) => void): void {
  fn(orig, clone);
  const oc = [...orig.children];
  const cc = [...clone.children];
  const len = Math.min(oc.length, cc.length);
  for (let i = 0; i < len; i++) zipWalk(oc[i]!, cc[i]!, fn);
}

/**
 * Rewrite lab/oklch/lch on the cloned subtree so html2canvas never sees unsupported color functions.
 */
function normalizeModernColorsForCapture(origRoot: HTMLElement, cloneRoot: HTMLElement): void {
  zipWalk(origRoot, cloneRoot, (orig, clone) => {
    if (!(orig instanceof HTMLElement && clone instanceof HTMLElement)) return;

    const cs = window.getComputedStyle(orig);

    for (const prop of COLOR_PROPERTIES) {
      const raw = cs.getPropertyValue(prop);
      if (!raw || raw === "rgba(0, 0, 0, 0)") continue;
      if (MODERN_COLOR_FN_RE.test(raw)) {
        const rgb = coerceColorToRgb(raw);
        if (rgb) clone.style.setProperty(prop, rgb);
      }
    }

    const bgImage = cs.getPropertyValue("background-image");
    if (bgImage && bgImage !== "none" && MODERN_COLOR_FN_RE.test(bgImage)) {
      const scrubbed = scrubModernColorFunctions(bgImage);
      if (MODERN_COLOR_FN_RE.test(scrubbed)) {
        clone.style.setProperty("background-image", "none");
        const fallbackBg =
          coerceColorToRgb(cs.backgroundColor) ??
          coerceColorToRgb(cs.color) ??
          "rgb(248,250,252)";
        clone.style.setProperty("background-color", fallbackBg);
      } else {
        clone.style.setProperty("background-image", scrubbed);
      }
    }

    const bs = cs.getPropertyValue("box-shadow");
    if (bs && bs !== "none" && MODERN_COLOR_FN_RE.test(bs)) {
      const scrubbedBs = scrubModernColorFunctions(bs);
      clone.style.setProperty(
        "box-shadow",
        MODERN_COLOR_FN_RE.test(scrubbedBs) ? "none" : scrubbedBs,
      );
    }

    const fl = cs.getPropertyValue("filter");
    if (fl && fl !== "none" && MODERN_COLOR_FN_RE.test(fl)) {
      const scrubbedFl = scrubModernColorFunctions(fl);
      clone.style.setProperty(
        "filter",
        MODERN_COLOR_FN_RE.test(scrubbedFl) ? "none" : scrubbedFl,
      );
    }

    const bd = cs.getPropertyValue("backdrop-filter");
    if (bd && bd !== "none" && MODERN_COLOR_FN_RE.test(bd)) {
      clone.style.setProperty("backdrop-filter", "none");
    }

    const outline = cs.getPropertyValue("outline");
    if (outline && outline !== "none" && MODERN_COLOR_FN_RE.test(outline)) {
      const scrubbedOl = scrubModernColorFunctions(outline);
      clone.style.setProperty(
        "outline",
        MODERN_COLOR_FN_RE.test(scrubbedOl) ? "none" : scrubbedOl,
      );
    }

    const txtDecor = cs.getPropertyValue("text-decoration");
    if (txtDecor && txtDecor !== "none" && MODERN_COLOR_FN_RE.test(txtDecor)) {
      const scrubbedTd = scrubModernColorFunctions(txtDecor);
      clone.style.setProperty(
        "text-decoration",
        MODERN_COLOR_FN_RE.test(scrubbedTd) ? "none" : scrubbedTd,
      );
    }

    if (MODERN_COLOR_FN_RE.test(cs.color)) {
      const rgb = coerceColorToRgb(cs.color);
      if (rgb) clone.style.setProperty("color", rgb);
    }

    const webkitFill = cs.getPropertyValue("-webkit-text-fill-color");
    if (webkitFill && MODERN_COLOR_FN_RE.test(webkitFill)) {
      const rgb = coerceColorToRgb(webkitFill);
      if (rgb) clone.style.setProperty("-webkit-text-fill-color", rgb);
    }
  });

  zipWalk(origRoot, cloneRoot, (orig, clone) => {
    if (!(orig instanceof SVGElement && clone instanceof SVGElement)) return;

    const attrColors = ["fill", "stroke", "stop-color", "flood-color", "lighting-color"] as const;
    for (const attr of attrColors) {
      const raw = orig.getAttribute(attr);
      if (raw && !raw.startsWith("url") && MODERN_COLOR_FN_RE.test(raw)) {
        const rgb = coerceColorToRgb(raw);
        if (rgb) clone.setAttribute(attr, rgb);
      }
    }

    if (orig instanceof SVGGraphicsElement && clone instanceof SVGGraphicsElement) {
      const gcs = window.getComputedStyle(orig);
      for (const prop of ["fill", "stroke"] as const) {
        const raw = gcs.getPropertyValue(prop);
        if (!raw || raw.startsWith("url")) continue;
        if (MODERN_COLOR_FN_RE.test(raw)) {
          const rgb = coerceColorToRgb(raw);
          if (rgb) clone.style.setProperty(prop, rgb);
        }
      }
    }
  });
}

function sliceDashboardCanvas(canvas: HTMLCanvasElement, slicePxHeight: number): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  let y = 0;
  while (y < canvas.height) {
    const h = Math.min(slicePxHeight, canvas.height - y);
    const c = document.createElement("canvas");
    c.width = canvas.width;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    out.push(c);
    y += h;
  }
  return out;
}

async function getA4ContentRectPt(): Promise<{ margin: number; contentW: number; contentH: number }> {
  const { default: jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "p", unit: "pt", format: "a4" });
  const margin = 36;
  const contentW = pdf.internal.pageSize.getWidth() - margin * 2;
  const contentH = pdf.internal.pageSize.getHeight() - margin * 2;
  return { margin, contentW, contentH };
}

export async function captureAnalyticsDashboard(element: HTMLElement): Promise<HTMLCanvasElement> {
  if (typeof window === "undefined") {
    throw new Error("Analytics export runs in the browser only.");
  }

  await document.fonts.ready.catch(() => {});
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
  await new Promise((r) => setTimeout(r, 220));

  const html2canvas = (await import("html2canvas")).default;

  return html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: "#ffffff",
    windowWidth: element.scrollWidth,
    windowHeight: element.scrollHeight,
    ignoreElements: (node) => isAnalyticsExportIgnored(node),
    onclone: (_clonedDoc, clonedEl) => {
      const root = clonedEl as HTMLElement;
      root.style.overflow = "visible";
      root.style.height = "auto";
      normalizeModernColorsForCapture(element, root);
    },
  });
}

export async function downloadAnalyticsPdf(element: HTMLElement, baseFilename: string): Promise<void> {
  const canvas = await captureAnalyticsDashboard(element);
  const { default: jsPDF } = await import("jspdf");
  const { margin, contentW, contentH } = await getA4ContentRectPt();

  const slicePxHeight = Math.max(1, Math.ceil((contentH * canvas.width) / contentW));
  const slices = sliceDashboardCanvas(canvas, slicePxHeight);

  const pdf = new jsPDF({ orientation: "p", unit: "pt", format: "a4" });

  slices.forEach((slice, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = slice.toDataURL("image/png");
    const drawH = (slice.height / canvas.width) * contentW;
    pdf.addImage(imgData, "PNG", margin, margin, contentW, drawH);
  });

  pdf.save(`${baseFilename}-${timestampSlug()}.pdf`);
}

const PPTX_SLIDE_W = 13.333;
const PPTX_SLIDE_H = 7.5;

export async function downloadAnalyticsPptx(element: HTMLElement, baseFilename: string): Promise<void> {
  const canvas = await captureAnalyticsDashboard(element);
  const { contentW, contentH } = await getA4ContentRectPt();
  const slicePxHeight = Math.max(1, Math.ceil((contentH * canvas.width) / contentW));
  const slices = sliceDashboardCanvas(canvas, slicePxHeight);

  const mod = await import("pptxgenjs");
  const PptxGenJS = mod.default ?? mod;
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "SmartDocs";
  pptx.company = "SmartDocs";
  pptx.subject = "Analytics export";
  pptx.title = "Analytics dashboard";

  for (const slice of slices) {
    const slide = pptx.addSlide();
    slide.background = { color: "FFFFFF" };
    const dataUrl = slice.toDataURL("image/png");
    const base64 = dataUrl.includes(",") ? dataUrl.split(",", 2)[1] : dataUrl;
    slide.addImage({
      data: base64,
      x: 0,
      y: 0,
      w: PPTX_SLIDE_W,
      h: PPTX_SLIDE_H,
      sizing: { type: "contain", w: PPTX_SLIDE_W, h: PPTX_SLIDE_H },
      altText: "Analytics dashboard screenshot",
    });
  }

  await pptx.writeFile({ fileName: `${baseFilename}-${timestampSlug()}.pptx`, compression: true });
}
