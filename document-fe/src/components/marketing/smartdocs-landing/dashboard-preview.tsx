"use client";

import { animate, motion, useInView } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileStack,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Recycle,
  Settings,
  Shield,
  Timer,
  Upload,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import * as React from "react";

import { easeOut } from "./motion-variants";
import { useAnimatedInt } from "./use-animated-int";

const WORKBENCH: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  badge?: number;
}[] = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: FileText, label: "Requests", badge: 1 },
  { icon: BarChart3, label: "Analytics" },
  { icon: FolderKanban, label: "Templates" },
  { icon: Users, label: "Clients" },
  { icon: FileStack, label: "Documents" },
  { icon: Bell, label: "Notifications" },
];

const ADMIN = [
  { icon: Shield, label: "Audit log" },
  { icon: Recycle, label: "Recycle bin" },
  { icon: Settings, label: "Settings" },
] as const;

/**
 * KPI cards — premium gradients matching Tailwind palette (inline so JIT always applies).
 * purple→pink, emerald→teal, blue→indigo, orange→red, indigo→violet, red→orange
 */
const KPI_DEF = [
  {
    key: "active",
    label: "Active requests",
    hint: "Excluding completed & closed.",
    gradient: "linear-gradient(135deg, #a855f7 0%, #ec4899 100%)",
    icon: Activity,
    target: 3,
    suffix: "",
    decimal: false as const,
  },
  {
    key: "done",
    label: "Completed",
    hint: "Finished in selected window (last 30 days).",
    gradient: "linear-gradient(135deg, #10b981 0%, #14b8a6 100%)",
    icon: CheckCircle2,
    target: 24,
    suffix: "",
    decimal: false as const,
  },
  {
    key: "cycle",
    label: "Avg. cycle",
    hint: "Created → completed (includes staff approval).",
    gradient: "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)",
    icon: Timer,
    target: 2.4,
    suffix: "d",
    decimal: true as const,
  },
  {
    key: "upload",
    label: "Avg. client upload",
    hint: "Invite → first file uploaded.",
    gradient: "linear-gradient(135deg, #fb923c 0%, #ef4444 100%)",
    icon: Upload,
    target: 14,
    suffix: "h",
    decimal: false as const,
  },
  {
    key: "review",
    label: "Awaiting review",
    hint: "Needs action.",
    gradient: "linear-gradient(135deg, #6366f1 0%, #7c3aed 100%)",
    icon: Clock,
    target: 2,
    suffix: "",
    decimal: false as const,
  },
  {
    key: "risk",
    label: "At risk",
    hint: "Open requests past their due date.",
    gradient: "linear-gradient(135deg, #ef4444 0%, #f97316 100%)",
    icon: AlertTriangle,
    target: 0,
    suffix: "",
    decimal: false as const,
  },
];

function KpiWaveDecoration() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[52px] text-white/25 select-none"
      aria-hidden
    >
      <svg viewBox="0 0 480 64" className="h-full w-full" preserveAspectRatio="none">
        <path
          fill="currentColor"
          d="M0,64 V38 C80,18 160,52 240,34 C320,16 400,44 480,28 V64 H0 Z"
          opacity={0.85}
        />
      </svg>
    </div>
  );
}

function KpiCard({
  label,
  hint,
  gradient,
  icon: Icon,
  target,
  suffix,
  decimal,
}: {
  label: string;
  hint: string;
  gradient: string;
  icon: LucideIcon;
  target: number;
  suffix: string;
  decimal?: boolean;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [display, setDisplay] = React.useState(decimal ? 0 : 0);

  React.useEffect(() => {
    if (!inView) return;
    const controls = animate(0, target, {
      duration: 1.05,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) =>
        setDisplay(decimal ? Math.round(v * 10) / 10 : Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, target, decimal]);

  const text =
    decimal && target % 1 !== 0 ? display.toFixed(1) : String(Math.round(display));

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45, ease: easeOut }}
      whileHover={{
        y: -4,
        scale: 1.02,
        transition: { duration: 0.2, ease: easeOut },
      }}
      style={{ background: gradient }}
      className="group relative flex min-h-[112px] flex-col overflow-hidden rounded-3xl p-5 shadow-[0_20px_44px_-14px_rgba(15,23,42,0.45)] ring-1 ring-white/25"
    >
      {/* Depth: inner gloss + edge shading */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.22] via-transparent to-black/[0.12]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-px rounded-[22px] bg-gradient-to-t from-black/[0.07] to-transparent opacity-80"
        aria-hidden
      />
      <KpiWaveDecoration />
      <div className="pointer-events-none absolute right-3 top-3 flex size-10 items-center justify-center rounded-full bg-white/20 shadow-inner backdrop-blur-sm ring-1 ring-white/30">
        <Icon className="size-[18px] text-white drop-shadow" aria-hidden strokeWidth={2} />
      </div>
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col pr-11">
        <span className="line-clamp-2 text-[9px] font-semibold uppercase leading-tight tracking-wide text-white/85 sm:text-[10px]">
          {label}
        </span>
        <span
          ref={ref}
          className="mt-2 text-xl font-bold tabular-nums leading-none tracking-tight text-white drop-shadow-sm sm:text-2xl"
        >
          {text}
          {suffix ? (
            <span className="text-lg font-semibold text-white/90 sm:text-xl">{suffix}</span>
          ) : null}
        </span>
        <p className="mt-auto pt-2 text-[10px] leading-snug text-white/70">{hint}</p>
      </div>
    </motion.div>
  );
}

const ACTIVE_ROWS = [
  {
    name: "Summit Lending — Refinance",
    viewed: true,
    pct: 92,
    missing: 1,
  },
  {
    name: "Northwind Capital — KYC",
    viewed: false,
    pct: 64,
    missing: 4,
  },
];

const DOC_STATUS = [
  { label: "Complete", pct: 62, tone: "bg-emerald-500" },
  { label: "In review", pct: 22, tone: "bg-sky-500" },
  { label: "Pending", pct: 11, tone: "bg-amber-400" },
  { label: "Missing", pct: 5, tone: "bg-rose-400" },
];

function PortfolioDonut({ pct }: { pct: number }) {
  const r = 15.9155;
  const dash = pct;
  const gap = 100 - pct;
  return (
    <div className="relative mx-auto flex size-24 items-center justify-center">
      <svg viewBox="0 0 36 36" className="size-full -rotate-90">
        <defs>
          <linearGradient id="donutGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22c55e" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="3.2"
          className="text-slate-200"
        />
        <motion.circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="url(#donutGrad)"
          strokeWidth="3.2"
          strokeLinecap="round"
          initial={{ strokeDasharray: "0 100" }}
          whileInView={{ strokeDasharray: `${dash} ${gap}` }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: easeOut, delay: 0.2 }}
        />
      </svg>
      <span className="absolute text-center">
        <motion.span
          initial={{ opacity: 0, scale: 0.85 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.6, type: "spring", stiffness: 280 }}
          className="block text-lg font-bold tabular-nums text-emerald-600"
        >
          {pct}%
        </motion.span>
        <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">avg</span>
      </span>
    </div>
  );
}

function GrowingNumber({ value }: { value: number }) {
  const { ref, display } = useAnimatedInt(value);
  return (
    <span ref={ref} className="tabular-nums">
      {display}
    </span>
  );
}

/** Floating toast cards — render outside any overflow-hidden hero frame so they are not clipped. */
export function DashboardPreviewFloatingChrome() {
  return (
    <>
      <motion.div
        className="pointer-events-none absolute left-2 top-3 z-[35] max-w-[min(220px,calc(100vw-3rem))] rounded-2xl border border-white/80 bg-white/95 px-3 py-2.5 shadow-xl shadow-violet-500/20 backdrop-blur-md sm:-left-1 sm:top-8 sm:max-w-[220px] md:-left-3 md:top-10 lg:-left-8"
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="pointer-events-auto flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" aria-hidden />
          <div className="min-w-0">
            <p className="text-xs font-semibold leading-snug text-[#0f172a]">Documents approved</p>
            <p className="mt-0.5 text-[10px] leading-snug text-slate-600">
              Sarah&apos;s loan docs approved <span className="text-emerald-600">✓</span>
            </p>
          </div>
        </div>
      </motion.div>

      <motion.div
        className="pointer-events-none absolute bottom-3 left-2 z-[35] w-[min(240px,calc(100vw-2.5rem))] max-w-[240px] rounded-2xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.18)] sm:bottom-[-0.35rem] sm:left-[-0.35rem] md:-bottom-2 md:-left-2 lg:-bottom-3 lg:-left-10"
        animate={{ y: [0, 4, 0] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
      >
        <div className="pointer-events-auto">
          <p className="text-[10px] font-semibold text-slate-600">Files collected this week</p>
          <p className="mt-0.5 text-xl font-bold tabular-nums text-[#0f172a]">
            <GrowingNumber value={47} />
          </p>
          <p className="mt-1 text-[10px] leading-tight text-slate-500">
            <span className="font-semibold text-emerald-600">+23%</span>
            <span> vs last week</span>
          </p>
          <div className="mt-3 space-y-2.5">
            <div>
              <div className="flex items-center justify-between gap-2 text-[9px] text-slate-500">
                <span className="font-medium">Email</span>
                <span className="tabular-nums font-semibold text-slate-700">70%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-[70%] rounded-full bg-gradient-to-r from-violet-600 to-violet-500" />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 text-[9px] text-slate-500">
                <span className="font-medium">Portal</span>
                <span className="tabular-nums font-semibold text-slate-700">30%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-[30%] rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-500" />
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
}

type DashboardPreviewProps = {
  /** Full-bleed width for hero aspect-frame (no max-width cap). */
  heroEmbedded?: boolean;
  /** When false, floating cards are omitted (mount `DashboardPreviewFloatingChrome` next to the clipped frame). */
  embedFloatingChrome?: boolean;
};

export function DashboardPreview({ heroEmbedded = false, embedFloatingChrome = true }: DashboardPreviewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, rotateX: heroEmbedded ? 0 : 5 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
      style={{ perspective: heroEmbedded ? undefined : 1200 }}
      className={
        heroEmbedded
          ? "relative w-full max-w-none"
          : "relative mx-auto w-full max-w-[720px] lg:max-w-[min(920px,100%)] xl:max-w-[960px]"
      }
    >
      {embedFloatingChrome ? <DashboardPreviewFloatingChrome /> : null}

      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_32px_64px_-16px_rgba(15,23,42,0.14)] ring-1 ring-white/70">
        <div className="flex border-b border-slate-100 bg-slate-50/90 px-3 py-1.5 sm:px-4">
          <div className="flex gap-1.5 py-1">
            <span className="size-2.5 rounded-full bg-rose-400/90" />
            <span className="size-2.5 rounded-full bg-amber-400/90" />
            <span className="size-2.5 rounded-full bg-emerald-400/90" />
          </div>
          <span className="mx-auto self-center text-[10px] text-slate-400">app.smartdocs.io</span>
        </div>

        <div className="flex min-h-0">
          <aside className="hidden w-[178px] shrink-0 flex-col border-r border-slate-100 bg-gradient-to-b from-slate-50 to-white py-2.5 pl-2.5 pr-1.5 text-[11px] sm:flex">
            <div className="mb-3 flex items-center gap-2 px-1.5">
              <span className="flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 shadow-md">
                <FileStack className="size-4 text-white" aria-hidden />
              </span>
              <span className="font-bold leading-tight text-slate-900">SmartDocs</span>
            </div>

            <p className="mb-1.5 px-2 text-[9px] font-bold uppercase tracking-wider text-violet-600">
              Workbench
            </p>
            <nav className="space-y-0.5">
              {WORKBENCH.map(({ icon: Icon, label, badge, active }) => (
                <div
                  key={label}
                  className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 font-medium ${
                    active ? "bg-white text-violet-700 shadow-sm" : "text-slate-600"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Icon className="size-3.5 shrink-0 opacity-85" aria-hidden />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge ? (
                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-violet-600 text-[9px] font-bold text-white">
                      {badge}
                    </span>
                  ) : null}
                </div>
              ))}
            </nav>

            <p className="mb-1.5 mt-4 px-2 text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Administration
            </p>
            <nav className="space-y-0.5">
              {ADMIN.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-medium text-slate-600"
                >
                  <Icon className="size-3.5 shrink-0 opacity-80" aria-hidden />
                  {label}
                </div>
              ))}
            </nav>

            <div className="mt-auto border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-2 py-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-700">
                  AC
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="truncate font-semibold text-slate-900">Alex Chen</p>
                  <p className="text-[10px] text-slate-500">Admin</p>
                </div>
              </div>
            </div>
          </aside>

          <div className="min-h-0 flex-1 overflow-hidden">
            <div className="space-y-2.5 p-2.5 sm:p-3">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.45, ease: easeOut }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-medium text-slate-400">Dashboard</span>
                  <span className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Bell className="size-3.5" aria-hidden />
                    <span className="flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                      2
                    </span>
                  </span>
                </div>
                <span className="mt-2 inline-flex rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                  Pipeline health
                </span>
                <h3 className="mt-2 text-lg font-bold leading-tight text-[#0f172a] sm:text-xl">
                  Welcome back, Alex
                </h3>
                <p className="mt-1 text-[11px] leading-snug text-slate-500">
                  You&apos;re signed in as Admin · Live snapshot of requests and completion quality.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.5, ease: easeOut }}
              >
                <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#0f172a]">Dashboard</p>
                    <p className="text-[10px] text-slate-500">
                      Pipeline health, active requests, and what needs attention.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-violet-700 shadow-sm"
                  >
                    View all requests
                    <ChevronRight className="size-3" aria-hidden />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:gap-2 md:grid-cols-3">
                  {KPI_DEF.map((k) => (
                    <KpiCard
                      key={k.key}
                      label={k.label}
                      hint={k.hint}
                      gradient={k.gradient}
                      icon={k.icon}
                      target={k.target}
                      suffix={k.suffix}
                      decimal={k.decimal}
                    />
                  ))}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, ease: easeOut }}
                className="grid gap-2.5 lg:grid-cols-5 lg:gap-3"
              >
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 lg:col-span-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[11px] font-bold text-slate-800">Active requests</p>
                    <span className="text-[10px] font-semibold text-violet-600">View all</span>
                  </div>
                  <ul className="space-y-1.5">
                    {ACTIVE_ROWS.map((row, i) => (
                      <motion.li
                        key={row.name}
                        initial={{ opacity: 0, x: -10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: i * 0.08 }}
                        className="rounded-lg bg-white p-2 shadow-sm ring-1 ring-slate-100"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 text-[11px] font-semibold leading-snug text-slate-900">
                            {row.name}
                          </p>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              row.viewed ? "bg-slate-100 text-slate-600" : "bg-sky-100 text-sky-800"
                            }`}
                          >
                            {row.viewed ? "Viewed" : "In progress"}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="relative grid size-10 shrink-0 place-items-center">
                            <svg viewBox="0 0 36 36" className="size-full -rotate-90">
                              <circle
                                cx="18"
                                cy="18"
                                r="15.9155"
                                fill="none"
                                stroke="#e2e8f0"
                                strokeWidth="3"
                              />
                              <circle
                                cx="18"
                                cy="18"
                                r="15.9155"
                                fill="none"
                                stroke="#8b5cf6"
                                strokeWidth="3"
                                strokeDasharray={`${row.pct} ${100 - row.pct}`}
                                strokeLinecap="round"
                              />
                            </svg>
                            <span className="absolute text-[9px] font-bold text-slate-700">{row.pct}%</span>
                          </div>
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[9px] font-bold text-violet-800">
                            {row.missing} missing
                          </span>
                          <button
                            type="button"
                            className="ml-auto rounded-md bg-violet-600 px-2 py-1 text-[9px] font-semibold text-white"
                          >
                            Client view
                          </button>
                        </div>
                      </motion.li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2 lg:col-span-2">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={{ duration: 0.45 }}
                    className="rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-50/90 to-white p-2.5 shadow-sm"
                  >
                    <p className="text-[11px] font-bold text-emerald-900">Portfolio health</p>
                    <p className="mt-0.5 text-[9px] leading-snug text-emerald-700/80">
                      Average required-document completion across active requests.
                    </p>
                    <PortfolioDonut pct={100} />
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    className="rounded-xl border border-slate-100 bg-white p-2.5 shadow-sm"
                  >
                    <p className="text-[11px] font-bold text-slate-800">Alerts</p>
                    <p className="mt-2 text-[10px] text-slate-500">2 items in review queue · none overdue</p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    className="rounded-xl border border-slate-100 bg-white p-2.5 shadow-sm"
                  >
                    <p className="text-[11px] font-bold text-slate-800">Documents by status</p>
                    <div className="mt-3 space-y-2">
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        {DOC_STATUS.map((s, idx) => (
                          <motion.div
                            key={s.label}
                            initial={{ width: 0 }}
                            whileInView={{ width: `${s.pct}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.65, ease: easeOut, delay: idx * 0.06 }}
                            className={`${s.tone} h-full shrink-0`}
                          />
                        ))}
                      </div>
                      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[9px] text-slate-600">
                        {DOC_STATUS.map((s) => (
                          <li key={s.label} className="flex items-center gap-1">
                            <span className={`size-1.5 rounded-full ${s.tone}`} />
                            {s.label} {s.pct}%
                          </li>
                        ))}
                      </ul>
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

    </motion.div>
  );
}
