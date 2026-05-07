"use client";

import Link from "next/link";

export function TrialBanner() {
  return (
    <div className="border-b border-slate-200/90 bg-white py-2.5 text-center">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-2 px-4 text-sm text-slate-700 sm:gap-4">
        <span className="font-medium">Start your free 14-day trial — No credit card required</span>
        <Link
          href="#pricing"
          className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-violet-700"
        >
          Get started free →
        </Link>
      </div>
    </div>
  );
}
