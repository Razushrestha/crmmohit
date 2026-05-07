import type { Metadata } from "next";

import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "SmartDocs — Document Collection, Simplified",
  description:
    "Secure client portal, tracked document requests, AI extraction, and compliance-grade audit trails for regulated teams.",
  robots: { index: true, follow: true },
  openGraph: {
    title: `SmartDocs — Document Collection · ${env.NEXT_PUBLIC_APP_NAME}`,
    description:
      "Stop chasing documents. Secure portal, checklists, reminders, and audit-ready workflows.",
  },
};

export default function LandingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
