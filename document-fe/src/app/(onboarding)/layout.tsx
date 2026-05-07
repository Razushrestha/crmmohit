import Link from "next/link";
import { FileLock2 } from "lucide-react";
import { redirect } from "next/navigation";

import { env } from "@/lib/env";
import { getSession } from "@/lib/auth/session";

/**
 * Stripe-style full-screen step before the main app shell. No sidebar.
 */
export default async function OnboardingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const org = session.user.organization;
  const bt = org?.business_type;
  if (typeof bt === "string" && bt.length > 0) {
    redirect("/dashboard");
  }
  if (session.user.is_platform) {
    redirect("/dashboard");
  }

  return (
    <div className="grid min-h-dvh w-full lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-slate-100 lg:flex">
        <div
          aria-hidden
          className="absolute inset-0 -z-0 bg-[radial-gradient(circle_at_top_left,theme(colors.slate.700/40),transparent_45%),radial-gradient(circle_at_bottom_right,theme(colors.slate.800/60),transparent_40%)]"
        />
        <Link
          href="/"
          className="relative z-10 flex items-center gap-2 text-lg font-semibold tracking-tight"
        >
          <FileLock2 className="h-5 w-5" aria-hidden />
          {env.NEXT_PUBLIC_APP_NAME}
        </Link>
        <div className="relative z-10 space-y-4">
          <p className="text-2xl leading-snug font-medium text-balance">
            We tailor document templates and checklists to how your firm
            works—so you see only what matters.
          </p>
          <p className="text-sm text-slate-300">
            Industry defaults · You can add custom categories anytime
          </p>
        </div>
        <p className="relative z-10 text-xs text-slate-400">
          © {new Date().getFullYear()} {env.NEXT_PUBLIC_APP_NAME}
        </p>
      </div>
      <main className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-lg">{children}</div>
      </main>
    </div>
  );
}
