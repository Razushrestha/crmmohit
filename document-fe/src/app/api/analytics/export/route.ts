import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Legacy endpoint: PDF/PPTX were plain-text metric summaries.
 * Visual exports now run client-side (Export menu) so files match the live dashboard.
 */
export async function GET() {
  return NextResponse.json(
    {
      error: {
        code: "deprecated_export_endpoint",
        message:
          "Use Analytics → Export → PDF or PowerPoint to download a screenshot-accurate copy of your current tab and filters.",
      },
    },
    { status: 410 },
  );
}
