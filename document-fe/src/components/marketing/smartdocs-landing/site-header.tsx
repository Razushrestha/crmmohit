"use client";

import { motion } from "framer-motion";
import { FileStack, Menu, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

const NAV = [
  { label: "Features", href: "#features" },
  { label: "Solutions", href: "#industries" },
  { label: "Pricing", href: "#pricing" },
  { label: "Resources", href: "#security" },
];

export function SiteHeader({ loginHref = "/login" }: { loginHref?: string }) {
  const [open, setOpen] = React.useState(false);

  return (
    <motion.header
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-50 border-b border-slate-200/60 bg-[#FAFAFA]/80 backdrop-blur-xl"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/landing" className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 shadow-lg shadow-violet-500/25">
            <FileStack className="size-5 text-white" aria-hidden />
          </span>
          <span className="text-lg font-bold tracking-tight text-[#1A1A1A]">SmartDocs</span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-violet-700"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href={loginHref}
            className="text-sm font-medium text-slate-700 transition-colors hover:text-violet-700"
          >
            Sign in
          </Link>
          <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.98 }}>
            <Link
              href="#pricing"
              className="inline-flex rounded-full bg-gradient-to-r from-violet-600 via-violet-500 to-fuchsia-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/30 ring-1 ring-white/20 transition-[box-shadow] hover:shadow-xl hover:shadow-fuchsia-500/25"
            >
              Start free trial
            </Link>
          </motion.div>
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-slate-700 md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      {open ? (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="border-t border-slate-200/60 bg-[#FAFAFA]/95 px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-3">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="py-2 text-sm font-medium text-slate-700"
                onClick={() => setOpen(false)}
              >
                {item.label}
              </a>
            ))}
            <Link href={loginHref} className="py-2 text-sm font-medium text-violet-700">
              Sign in
            </Link>
            <Link
              href="#pricing"
              className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 py-3 text-center text-sm font-semibold text-white"
              onClick={() => setOpen(false)}
            >
              Start free trial
            </Link>
          </div>
        </motion.div>
      ) : null}
    </motion.header>
  );
}
