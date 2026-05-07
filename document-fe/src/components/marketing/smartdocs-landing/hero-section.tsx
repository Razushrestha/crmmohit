"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Landmark, Lock, Play, Shield, Star } from "lucide-react";
import Link from "next/link";

import { DashboardPreview, DashboardPreviewFloatingChrome } from "./dashboard-preview";
import { easeOut } from "./motion-variants";

const TRUST_BADGES = [
  { icon: Shield, label: "SOC 2 Type II" },
  { icon: Lock, label: "Bank-grade encryption" },
  { icon: Landmark, label: "ASIC compliant" },
  { icon: Star, label: "4.9/5 rating" },
] as const;

function HeroDashboardFrame() {
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <div className="relative mx-auto w-full max-w-[min(1080px,100%)]">
      <div
        className="pointer-events-none absolute -inset-8 rounded-[2.25rem] bg-gradient-to-tr from-violet-500/28 via-fuchsia-400/16 to-cyan-400/10 blur-3xl"
        aria-hidden
      />
      <motion.div
        className="relative"
        animate={reduceMotion ? undefined : { y: [0, -7, 0] }}
        transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Floats sit OUTSIDE overflow-hidden so toasts are never clipped; tilt wraps mock + floats */}
        <div className="relative lg:rotate-[1deg]" style={{ transformOrigin: "center center" }}>
          {/* 16/10 + overflow clip = object-cover behavior; origin-top + scale >1 zooms into header/KPIs */}
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl border border-gray-200/30 bg-white shadow-2xl shadow-slate-900/15">
            <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
              <div className="absolute left-1/2 top-0 w-full min-w-full max-w-none origin-top -translate-x-1/2 scale-[1.05] sm:scale-[1.12] lg:scale-[1.2]">
                <DashboardPreview heroEmbedded embedFloatingChrome={false} />
              </div>
            </div>
          </div>
          <DashboardPreviewFloatingChrome />
        </div>
      </motion.div>
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="relative px-4 pb-24 pt-10 sm:px-6 lg:px-8 lg:pb-32 lg:pt-12">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-center lg:gap-12 xl:gap-16">
        <div className="mx-auto max-w-xl text-center lg:mx-0 lg:max-w-none lg:text-left">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: easeOut }}
            className="inline-flex items-center gap-2 rounded-full border border-violet-200/90 bg-violet-50/90 px-4 py-2 text-xs font-semibold text-violet-900 shadow-sm backdrop-blur-sm"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-violet-400 opacity-50" />
              <span className="relative inline-flex size-2 rounded-full bg-violet-600" />
            </span>
            The Document Operating System for Regulated Firms
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.06, ease: easeOut }}
            className="mt-6 text-balance text-4xl font-bold leading-[1.12] tracking-tight text-[#0f172a] sm:text-5xl lg:text-[3.15rem] xl:text-[3.45rem]"
          >
            Stop Chasing Documents.
            <span className="mt-2 block text-[#0f172a]">Close Files 3× Faster.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.14, ease: easeOut }}
            className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0"
          >
            SmartDocs replaces messy email threads with a secure client portal, tracked checklists, and built-in
            compliance — built for mortgage brokers, accountants, and regulated firms.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.22, ease: easeOut }}
            className="mt-10 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
          >
            <motion.div
              animate={{
                boxShadow: [
                  "0 14px 44px -10px rgba(124, 58, 237, 0.42)",
                  "0 18px 52px -8px rgba(167, 139, 250, 0.38)",
                  "0 14px 44px -10px rgba(124, 58, 237, 0.42)",
                ],
              }}
              transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              className="rounded-xl"
            >
              <Link
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-xl bg-[#7c3aed] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-500/35 ring-1 ring-white/20 transition-colors hover:bg-[#6d28d9]"
              >
                Start Free Trial — No Credit Card
                <ArrowRight className="size-4 shrink-0" aria-hidden />
              </Link>
            </motion.div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-md transition-colors hover:border-violet-200 hover:bg-slate-50"
              onClick={() => document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" })}
            >
              <Play className="size-4 shrink-0 fill-violet-600 text-violet-600" aria-hidden />
              Watch 2-Min Demo
            </motion.button>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="mt-12 text-sm font-medium text-slate-500"
          >
            Trusted by 500+ regulated firms
          </motion.p>

          <motion.ul
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.55 }}
            className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start"
          >
            {TRUST_BADGES.map(({ icon: Icon, label }, i) => (
              <motion.li
                key={label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + i * 0.07 }}
              >
                <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white/90 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-sm">
                  <Icon
                    className={
                      i === 3
                        ? "size-3.5 shrink-0 fill-amber-400 text-amber-500"
                        : "size-3.5 shrink-0 text-violet-600"
                    }
                    strokeWidth={i === 3 ? 0 : 2}
                    aria-hidden
                  />
                  {label}
                </span>
              </motion.li>
            ))}
          </motion.ul>
        </div>

        <div className="relative flex w-full justify-center lg:justify-end">
          <HeroDashboardFrame />
        </div>
      </div>
    </section>
  );
}
