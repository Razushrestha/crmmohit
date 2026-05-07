import Link from "next/link";
import { FileLock2, ShieldCheck } from "lucide-react";

import { env } from "@/lib/env";

/**
 * Applicant-facing layout. Intentionally free of the authenticated app
 * chrome (no sidebar, no topbar, no user menu) since this surface is
 * reachable only via magic link from the applicant's email and should
 * never reveal the broker workspace.
 */
export default function PortalLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="from-brand-50/35 via-background to-violet-100/30 flex min-h-dvh flex-col bg-gradient-to-br">
      <header className="bg-background/85 sticky top-0 z-10 border-b backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight"
          >
            <span className="from-brand-500/15 to-violet-500/20 inline-flex size-7 items-center justify-center rounded-full bg-gradient-to-br">
              <FileLock2 className="h-4 w-4" aria-hidden />
            </span>
            {env.NEXT_PUBLIC_APP_NAME}
          </Link>
          <span className="text-muted-foreground hidden items-center gap-1.5 rounded-full border bg-white/75 px-2.5 py-1 text-xs shadow-sm sm:flex">
            <ShieldCheck aria-hidden className="size-3.5" />
            Encrypted end-to-end
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-10">
        {children}
      </main>

      <footer className="border-t bg-white/50 backdrop-blur">
        <div className="text-muted-foreground mx-auto flex w-full max-w-3xl flex-col gap-1 px-4 py-4 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {env.NEXT_PUBLIC_APP_NAME}. Secure
            document collection portal.
          </p>
          <p>Need help? Reply to the email that brought you here.</p>
        </div>
      </footer>
    </div>
  );
}
