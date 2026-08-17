import { readFileSync } from "node:fs";
import { join } from "node:path";

import { env } from "@/lib/env";

import { PrivacyIframe } from "./privacy-iframe.client";

function interpolatePolicy(html: string): string {
  const pairs: readonly [string, string][] = [
    ["[Platform Name]", env.NEXT_PUBLIC_APP_NAME],
    ["[Company Name]", env.NEXT_PUBLIC_COMPANY_NAME],
    ["[Website URL]", env.NEXT_PUBLIC_APP_ORIGIN],
    ["[Contact Email]", env.NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL],
    ["[Effective Date]", env.NEXT_PUBLIC_PRIVACY_EFFECTIVE_DATE],
    ["[Jurisdiction]", env.NEXT_PUBLIC_LEGAL_JURISDICTION],
    ["[Company Address]", env.NEXT_PUBLIC_COMPANY_POSTAL_ADDRESS],
  ];
  let out = html;
  for (const [from, to] of pairs) {
    out = out.split(from).join(to);
  }
  out = out.replaceAll("Version 1.1", `Version ${env.NEXT_PUBLIC_LEGAL_VERSION}`);

  const initial = (
    env.NEXT_PUBLIC_COMPANY_NAME.trim().charAt(0) || env.NEXT_PUBLIC_APP_NAME.trim().charAt(0) || "P"
  ).toUpperCase();
  out = out
    .split(`<div class="brand-mark">P</div>`)
    .join(`<div class="brand-mark">${initial}</div>`);
  out = out
    .split(`<a href="#" class="brand"`)
    .join(`<a href="${env.NEXT_PUBLIC_APP_ORIGIN}" class="brand" rel="noreferrer"`);

  // Avoid opening in-app same-origin nav in a new window from the embedded policy.
  out = out.replace(/<base[^>]*>\s*/gi, "");

  return out;
}

export function PrivacyServerBody() {
  const path = join(
    process.cwd(),
    "src",
    "content",
    "privacy",
    "_extracted.html",
  );
  const raw = readFileSync(path, "utf8");
  return <PrivacyIframe srcDoc={interpolatePolicy(raw)} />;
}
