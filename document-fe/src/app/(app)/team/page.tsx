import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Team" };

/**
 * @deprecated Team management lives under /settings/billing-team (sidebar: Billing & team management).
 */
export default function TeamRoute() {
  redirect("/settings/billing-team");
}
