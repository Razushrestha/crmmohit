import type { Metadata } from "next";

import { PrivacyServerBody } from "@/components/legal/privacy/privacy-server-body";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How we collect, use, and protect personal and sensitive information.",
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  return <PrivacyServerBody />;
}
