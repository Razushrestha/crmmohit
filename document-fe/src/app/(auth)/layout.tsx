import Link from "next/link";
import { FileLock2 } from "lucide-react";

import { env } from "@/lib/env";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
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
            Collect, review, and close faster. One audited workspace for every
            client document your team needs.
          </p>
          <p className="text-sm text-slate-300">
            Automated reminders · Compliance-ready audit log · Secure client
            portal
          </p>
        </div>
        <p className="relative z-10 text-xs text-slate-400">
          © {new Date().getFullYear()} {env.NEXT_PUBLIC_APP_NAME}. All rights
          reserved.
        </p>
      </div>
      <main className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
