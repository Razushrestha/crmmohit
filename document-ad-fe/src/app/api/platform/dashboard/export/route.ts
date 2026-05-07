import { Buffer } from "node:buffer";
import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import PptxGenJS from "pptxgenjs";

import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import {
  PLATFORM_ANALYTICS_EMPTY_VERTICAL_SENTINEL,
  parseVerticalSearchParam,
  verticalKeysForOverviewApi,
} from "@/lib/platform/analytics-vertical";

export const runtime = "nodejs";

type RangeValue = "7d" | "30d" | "90d" | "365d";

function parseRange(input: string | null): RangeValue {
  if (input === "7d" || input === "30d" || input === "90d" || input === "365d") {
    return input;
  }
  return "30d";
}

function rangeLabel(range: RangeValue): string {
  switch (range) {
    case "7d":
      return "Last 7 days";
    case "90d":
      return "Last 90 days";
    case "365d":
      return "Last 12 months";
    default:
      return "Last 30 days";
  }
}

function toCurrency(cents: number): string {
  return (cents / 100).toLocaleString(undefined, {
    style: "currency",
    currency: "AUD",
  });
}

async function buildPdfBuffer(input: {
  range: RangeValue;
  generatedAt: Date;
  overview: Awaited<ReturnType<typeof platformApi.dashboardOverview>>;
  verticalLabel: string;
}): Promise<Buffer> {
  const { overview, range, generatedAt, verticalLabel } = input;
  const pdf = await PDFDocument.create();
  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([842, 595]);
  const { width, height } = page.getSize();

  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height,
    color: rgb(0.98, 0.97, 1),
  });
  page.drawRectangle({
    x: 32,
    y: height - 92,
    width: width - 64,
    height: 56,
    color: rgb(0.56, 0.36, 0.95),
  });
  page.drawText("Super Admin Dashboard Report", {
    x: 48,
    y: height - 70,
    size: 18,
    color: rgb(1, 1, 1),
    font: fontBold,
  });
  page.drawText(
    `${rangeLabel(range)}  •  ${verticalLabel}  •  Generated ${generatedAt.toISOString()}`,
    {
      x: 48,
      y: height - 88,
      size: 9,
      color: rgb(0.95, 0.93, 1),
      font: fontRegular,
    },
  );

  const lines = [
    `MRR: ${toCurrency(overview.kpis.mrr_cents)}`,
    `ARR: ${toCurrency(overview.kpis.arr_cents)}`,
    `Active tenants: ${overview.kpis.active_tenants}`,
    `Trial tenants: ${overview.kpis.trial_tenants}`,
    `Churned (30d): ${overview.kpis.churned_last_30_days}`,
    `Document uploads (${rangeLabel(range)}): ${overview.kpis.document_uploads_in_range}`,
    `OCR backlog (pending/processing): ${overview.kpis.ocr_queue_backlog}`,
    `Open support tickets: ${overview.kpis.support_open_items}`,
    `Storage: ${(overview.kpis.storage_utilization_bytes / 1024 ** 3).toFixed(2)} GB`,
  ];
  page.drawText("Executive KPIs", {
    x: 48,
    y: height - 132,
    size: 13,
    color: rgb(0.12, 0.16, 0.24),
    font: fontBold,
  });
  let y = height - 150;
  for (const line of lines) {
    page.drawText(`• ${line}`, {
      x: 52,
      y,
      size: 10,
      color: rgb(0.2, 0.23, 0.31),
      font: fontRegular,
    });
    y -= 16;
  }

  page.drawText("Industry Segmentation", {
    x: 430,
    y: height - 132,
    size: 13,
    color: rgb(0.12, 0.16, 0.24),
    font: fontBold,
  });
  let iy = height - 150;
  for (const item of overview.industry_segmentation.slice(0, 8)) {
    page.drawText(`• ${item.segment}: ${item.count}`, {
      x: 434,
      y: iy,
      size: 10,
      color: rgb(0.2, 0.23, 0.31),
      font: fontRegular,
    });
    iy -= 16;
  }

  const page2 = pdf.addPage([842, 595]);
  page2.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.96, 0.98, 1) });
  page2.drawRectangle({
    x: 32,
    y: height - 92,
    width: width - 64,
    height: 56,
    color: rgb(0.23, 0.54, 0.94),
  });
  page2.drawText("Revenue Trend", {
    x: 48,
    y: height - 70,
    size: 18,
    color: rgb(1, 1, 1),
    font: fontBold,
  });
  let ty = height - 120;
  for (const trend of overview.trends) {
    page2.drawText(
      `${trend.month} | New tenants ${trend.new_tenants} | Docs ${trend.documents_processed} | MRR ${toCurrency(trend.mrr_snapshot_cents)}`,
      {
        x: 48,
        y: ty,
        size: 10,
        color: rgb(0.2, 0.23, 0.31),
        font: fontRegular,
      },
    );
    ty -= 18;
  }

  const bytes = await pdf.save();
  return Buffer.from(bytes);
}

async function buildPptBuffer(input: {
  range: RangeValue;
  generatedAt: Date;
  overview: Awaited<ReturnType<typeof platformApi.dashboardOverview>>;
  verticalLabel: string;
}): Promise<Buffer> {
  const { overview, range, generatedAt, verticalLabel } = input;
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "SmartDocs";
  pptx.company = "SmartDocs";
  pptx.subject = "Super Admin Dashboard";
  pptx.title = "Dashboard Export";

  const title = pptx.addSlide();
  title.background = { color: "F5F3FF" };
  title.addShape(pptx.ShapeType.roundRect, {
    x: 0.4,
    y: 0.35,
    w: 12.5,
    h: 1.4,
    fill: { color: "8B5CF6" },
    line: { color: "8B5CF6" },
  });
  title.addText("Super Admin Dashboard Report", {
    x: 0.8,
    y: 0.72,
    w: 12,
    h: 0.6,
    fontSize: 28,
    bold: true,
    color: "FFFFFF",
  });
  title.addText(
    `Range: ${rangeLabel(range)}\nBusinesses: ${verticalLabel}\nGenerated: ${generatedAt.toISOString()}`,
    {
      x: 0.6,
      y: 1.5,
      w: 12,
      h: 1.0,
      fontSize: 14,
      color: "4B5563",
    },
  );

  const kpiSlide = pptx.addSlide();
  kpiSlide.background = { color: "EEF2FF" };
  kpiSlide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 0.45,
    w: 12.3,
    h: 0.8,
    fill: { color: "6366F1" },
    line: { color: "6366F1" },
  });
  kpiSlide.addText("Executive KPIs", {
    x: 0.85,
    y: 0.66,
    w: 6,
    h: 0.5,
    fontSize: 20,
    bold: true,
    color: "FFFFFF",
  });
  const kpiText = [
    `MRR: ${toCurrency(overview.kpis.mrr_cents)}`,
    `ARR: ${toCurrency(overview.kpis.arr_cents)}`,
    `Active tenants: ${overview.kpis.active_tenants}`,
    `Trial tenants: ${overview.kpis.trial_tenants}`,
    `Churned (30d): ${overview.kpis.churned_last_30_days}`,
    `Document uploads (${rangeLabel(range)}): ${overview.kpis.document_uploads_in_range}`,
    `OCR backlog: ${overview.kpis.ocr_queue_backlog}`,
    `Support queue: ${overview.kpis.support_open_items}`,
  ].join("\n");
  kpiSlide.addText(kpiText, {
    x: 0.8,
    y: 1.1,
    w: 6.5,
    h: 4,
    fontSize: 15,
    color: "111827",
    bullet: { indent: 18 },
  });

  const industryText = overview.industry_segmentation
    .map((item) => `${item.segment}: ${item.count}`)
    .join("\n");
  kpiSlide.addText("Industry Segmentation", {
    x: 7.0,
    y: 0.9,
    w: 5,
    h: 0.4,
    fontSize: 16,
    bold: true,
    color: "1F2937",
  });
  kpiSlide.addText(industryText || "No data", {
    x: 7.0,
    y: 1.3,
    w: 5,
    h: 4,
    fontSize: 13,
    color: "111827",
    bullet: { indent: 16 },
  });

  const trendSlide = pptx.addSlide();
  trendSlide.background = { color: "EFF6FF" };
  trendSlide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 0.45,
    w: 12.3,
    h: 0.8,
    fill: { color: "3B82F6" },
    line: { color: "3B82F6" },
  });
  trendSlide.addText("Revenue Trend (6 months)", {
    x: 0.85,
    y: 0.66,
    w: 10,
    h: 0.5,
    fontSize: 20,
    bold: true,
    color: "FFFFFF",
  });
  const trendRows = overview.trends
    .map(
      (trend) =>
        `${trend.month} | New tenants ${trend.new_tenants} | Docs ${trend.documents_processed} | MRR ${toCurrency(trend.mrr_snapshot_cents)}`,
    )
    .join("\n");
  trendSlide.addText(trendRows || "No trend data available", {
    x: 0.8,
    y: 1.2,
    w: 12,
    h: 4.5,
    fontSize: 14,
    color: "111827",
  });

  const raw = await pptx.write({ outputType: "nodebuffer" });
  if (Buffer.isBuffer(raw)) {
    return raw;
  }
  if (raw instanceof Uint8Array) {
    return Buffer.from(raw);
  }
  if (raw instanceof ArrayBuffer) {
    return Buffer.from(raw);
  }
  if (typeof raw === "string") {
    return Buffer.from(raw, "binary");
  }

  return Buffer.from([]);
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: { code: "unauthenticated", message: "Not signed in." } },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const format = (url.searchParams.get("format") ?? "pdf").toLowerCase();
  const range = parseRange(url.searchParams.get("range"));

  if (format !== "pdf" && format !== "ppt" && format !== "pptx") {
    return NextResponse.json(
      { error: { code: "invalid_export_format", message: "Use format=pdf or format=pptx." } },
      { status: 400 },
    );
  }

  const generatedAt = new Date();
  const verticalRaw = url.searchParams.get("vertical");
  const industries = await platformApi.listDocumentBlueprintIndustries(session.token);
  const registryKeys = industries.items.map((i) => i.key);
  const parsedVertical = parseVerticalSearchParam(verticalRaw ?? undefined);
  const apiVerticalKeys = verticalKeysForOverviewApi(parsedVertical, registryKeys);

  const verticalLabel =
    registryKeys.length === 0
      ? "No businesses registered"
      : apiVerticalKeys === undefined
        ? "All registered businesses"
        : apiVerticalKeys.length === 1 &&
            apiVerticalKeys[0] === PLATFORM_ANALYTICS_EMPTY_VERTICAL_SENTINEL
          ? "No matching selection"
          : apiVerticalKeys.join(", ");

  const overview = await platformApi.dashboardOverview(session.token, {
    range,
    verticalKeys: apiVerticalKeys,
  });
  const stamp = generatedAt.toISOString().slice(0, 10);

  if (format === "pdf") {
    const pdfBuffer = await buildPdfBuffer({
      overview,
      range,
      generatedAt,
      verticalLabel,
    });
    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="platform-dashboard-${range}-${stamp}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const pptBuffer = await buildPptBuffer({
    overview,
    range,
    generatedAt,
    verticalLabel,
  });
  return new NextResponse(new Uint8Array(pptBuffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="platform-dashboard-${range}-${stamp}.pptx"`,
      "Cache-Control": "no-store",
    },
  });
}
