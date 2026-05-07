"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Check,
  ClipboardCheck,
  ClipboardList,
  FileStack,
  Globe,
  GraduationCap,
  Home,
  LayoutGrid,
  Layers,
  LineChart,
  Lock,
  Play,
  Quote,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { easeInOut, easeOut, staggerContainer } from "./motion-variants";

export { HowItWorksSection } from "./how-it-works-section";

function SectionHeading({
  eyebrow,
  title,
  subtitle,
  id,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  id?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.65, ease: easeOut }}
      id={id}
      className="mx-auto mb-14 max-w-3xl text-center scroll-mt-28"
    >
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-violet-600">{eyebrow}</p>
      <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-[#1A1A1A] sm:text-4xl md:text-5xl">
        {title}
      </h2>
      <p className="mt-4 text-pretty text-lg text-slate-600">{subtitle}</p>
    </motion.div>
  );
}

const PROBLEM_LIST_VARIANTS = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.09, delayChildren: 0.08 },
  },
} as const;

const PROBLEM_ITEM_VARIANTS = {
  hidden: { opacity: 0, x: -14 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.45, ease: easeOut } },
} as const;

const SOLUTION_ITEM_VARIANTS = {
  hidden: { opacity: 0, x: 14 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.45, ease: easeOut } },
} as const;

export function ProblemSolutionSection() {
  const oldWay = [
    "Chasing documents over email with zero tracking",
    "No live view of uploads vs missing items",
    "Manual reminders eating hours every week",
    "Files scattered across inboxes and drives",
    "Weak audit trail when regulators ask questions",
  ];
  const smartDocs = [
    "Structured checklists via secure OTP portal",
    "Real-time pipeline visibility on every request",
    "Automated email & SMS reminders",
    "Single workspace — searchable and scoped",
    "Immutable audit log — every action timestamped",
  ];

  return (
    <section
      id="problem-solution"
      className="relative scroll-mt-24 bg-gradient-to-b from-slate-50/90 via-white to-white px-4 py-20 sm:px-6 md:py-28 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: easeOut }}
          className="mx-auto mb-14 max-w-3xl text-center md:mb-16"
        >
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-600">Why SmartDocs</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-[#0f172a] sm:text-4xl md:text-5xl">
            Stop chasing. Start closing.
          </h2>
          <p className="mt-5 text-pretty text-lg leading-relaxed text-slate-700 sm:text-xl">
            Email wasn&apos;t built for regulated workflows. Every missing document costs time, margin, and trust—and
            weak audit trails cost even more when regulators ask questions.
          </p>
        </motion.div>

        <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-10">
          {/* Old Way — lower visual weight */}
          <motion.div
            initial={{ opacity: 0, x: -48 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.7, ease: easeOut }}
            whileHover={{
              y: -4,
              transition: { duration: 0.2, ease: easeOut },
            }}
            className="rounded-3xl border border-gray-200/90 bg-red-50/60 p-8 opacity-90 shadow-lg shadow-slate-200/30 ring-1 ring-red-100/50 backdrop-blur-[1px] transition-shadow duration-200 hover:shadow-xl hover:shadow-slate-400/25 md:p-9"
          >
            <p className="text-sm font-semibold uppercase tracking-wider text-gray-500">The old way</p>
            <motion.ul
              className="mt-7 space-y-5"
              variants={PROBLEM_LIST_VARIANTS}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-30px" }}
            >
              {oldWay.map((t) => (
                <motion.li
                  key={t}
                  variants={PROBLEM_ITEM_VARIANTS}
                  className="flex gap-3.5 text-[15px] leading-snug text-gray-600"
                >
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-white/80 shadow-sm ring-1 ring-red-100">
                    <X className="size-3.5 text-rose-500" strokeWidth={2.5} aria-hidden />
                  </span>
                  <span className="min-w-0">{t}</span>
                </motion.li>
              ))}
            </motion.ul>
          </motion.div>

          {/* SmartDocs — prominence + glow */}
          <div className="relative lg:z-[1] lg:-mt-1 lg:min-h-[min-content]">
            <div
              className="pointer-events-none absolute -inset-10 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.14)_0%,transparent_68%)] blur-2xl"
              aria-hidden
            />
            <motion.div
              initial={{ opacity: 0, x: 48 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.7, ease: easeOut }}
              whileHover={{
                y: -4,
                transition: { duration: 0.2, ease: easeOut },
              }}
              className="relative rounded-3xl bg-gradient-to-br from-violet-400/35 via-fuchsia-400/25 to-violet-600/30 p-[1px] shadow-[0_24px_48px_-12px_rgba(124,58,237,0.22),0_8px_24px_-8px_rgba(15,23,42,0.08)] ring-1 ring-violet-300/50 transition-shadow duration-200 hover:shadow-[0_32px_60px_-12px_rgba(124,58,237,0.32),0_14px_32px_-8px_rgba(15,23,42,0.12)] lg:scale-[1.02]"
            >
              <div className="rounded-[22px] bg-gradient-to-br from-white to-slate-50/40 p-8 md:p-9">
                <p className="text-sm font-semibold uppercase tracking-wider text-violet-700">With SmartDocs</p>
                <motion.ul
                  className="mt-7 space-y-5"
                  variants={PROBLEM_LIST_VARIANTS}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-30px" }}
                >
                  {smartDocs.map((t) => (
                    <motion.li
                      key={t}
                      variants={SOLUTION_ITEM_VARIANTS}
                      className="flex gap-3.5 text-[15px] font-medium leading-snug text-slate-900"
                    >
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 ring-1 ring-emerald-500/25">
                        <Check className="size-3.5 text-emerald-600" strokeWidth={3} aria-hidden />
                      </span>
                      <span className="min-w-0">{t}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

const FEATURES = [
  {
    title: "Branded Client Portal",
    body: "A white-label client experience — OTP access, your branding, and every upload tied to the right request.",
    icon: FileStack,
    iconBg: "bg-violet-600 shadow-md shadow-violet-600/30",
  },
  {
    title: "Smart Checklists",
    body: "Structured lines with due dates, assignments, and reminders so nothing slips through email cracks.",
    icon: ClipboardList,
    iconBg: "bg-blue-600 shadow-md shadow-blue-600/30",
  },
  {
    title: "AI Metadata Extraction",
    body: "Pull names, dates, and amounts into structured fields with confidence scores for faster reviews.",
    icon: Star,
    iconBg: "bg-teal-500 shadow-md shadow-teal-500/30",
  },
  {
    title: "Review & Approve",
    body: "Queue work by priority, approve or request replacements, and keep feedback visible to clients.",
    icon: ClipboardCheck,
    iconBg: "bg-orange-500 shadow-md shadow-orange-500/30",
  },
  {
    title: "Operational Dashboard",
    body: "Live volume, cycle times, and at-risk items — see pipeline health before your first meeting.",
    icon: LayoutGrid,
    iconBg: "bg-indigo-950 shadow-md shadow-indigo-950/35",
  },
  {
    title: "Enterprise Controls",
    body: "RBAC, scoped visibility, retention windows, and an immutable audit trail built for regulators.",
    icon: Shield,
    iconBg: "bg-cyan-600 shadow-md shadow-cyan-600/30",
  },
] as const;

export function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-24 bg-[#F8F9FB] px-4 py-24 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.65, ease: easeOut }}
        className="mx-auto max-w-3xl text-center"
      >
        <h2 className="text-balance text-3xl font-bold tracking-tight text-[#0f172a] sm:text-4xl md:text-[2.75rem] md:leading-tight">
          One platform. Every document. Zero email.
        </h2>
        <p className="mt-4 text-pretty text-base text-slate-600 sm:text-lg">
          Collect files through a secure portal, track every item on a live checklist, and prove how documents were
          handled — without forwarding chains or mystery attachments.
        </p>
      </motion.div>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-60px" }}
        className="mx-auto mt-14 grid max-w-6xl gap-8 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3"
      >
        {FEATURES.map((f, i) => (
          <motion.article
            key={f.title}
            variants={{
              hidden: { opacity: 0, y: 22 },
              visible: {
                opacity: 1,
                y: 0,
                transition: { delay: i * 0.06, duration: 0.55, ease: easeOut },
              },
            }}
            whileHover={{
              y: -4,
              boxShadow: "0 24px 48px -12px rgba(15, 23, 42, 0.14)",
              transition: { type: "spring", stiffness: 420, damping: 28 },
            }}
            className="group flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.06)] sm:p-7"
          >
            <div
              className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-white ${f.iconBg}`}
            >
              <f.icon className="size-[22px]" strokeWidth={2} aria-hidden />
            </div>
            <h3 className="mt-5 text-lg font-bold text-[#0f172a]">{f.title}</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{f.body}</p>
            <a
              href="#pricing"
              className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-violet-600 transition-colors hover:text-violet-700"
            >
              Learn more
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
          </motion.article>
        ))}
      </motion.div>
    </section>
  );
}

const INDUSTRIES = [
  {
    title: "Accounting",
    description:
      "Tax-season surge workflows, signed PDFs, and audit-ready exports — without spreadsheet chaos.",
    tags: ["Tax season", "8879 forms", "Audit ready"],
    icon: BarChart3,
    iconBg: "bg-blue-500 shadow-sm shadow-blue-500/30",
  },
  {
    title: "Finance & Brokerage",
    description:
      "Loan packaging, statements, and settlement packs tracked end-to-end so nothing hides in email.",
    tags: ["Loan files", "Bank statements", "Settlement"],
    icon: LineChart,
    iconBg: "bg-emerald-500 shadow-sm shadow-emerald-500/30",
  },
  {
    title: "Mortgage Services",
    description:
      "Refinance and purchase checklists with LOS-friendly statuses your processors can rely on.",
    tags: ["Refinance", "First home", "Construction"],
    icon: Home,
    iconBg: "bg-violet-600 shadow-sm shadow-violet-600/30",
  },
  {
    title: "Insurance",
    description:
      "Claims evidence, policy endorsements, and payout documentation organized under SLAs you can prove.",
    tags: ["Claims", "Policies", "Fast payout"],
    icon: Shield,
    iconBg: "bg-orange-500 shadow-sm shadow-orange-500/30",
  },
  {
    title: "Legal",
    description:
      "Discovery uploads, closing binders, and matter-scoped review with an immutable handling trail.",
    tags: ["Litigation", "Conveyancing", "Discovery"],
    icon: Star,
    iconBg: "bg-slate-700 shadow-sm shadow-slate-700/35",
  },
  {
    title: "Education & Migration",
    description:
      "Visa evidence bundles, agent-ready portals, and reminders applicants actually complete on time.",
    tags: ["Student visa", "Skilled migration", "Agent portal"],
    icon: GraduationCap,
    iconBg: "bg-pink-500 shadow-sm shadow-pink-500/30",
  },
  {
    title: "Other Services",
    description:
      "Configure templates, brand the portal, and extend via API when off-the-shelf workflows are not enough.",
    tags: ["Custom workflows", "White-label", "API"],
    icon: Briefcase,
    iconBg: "bg-teal-500 shadow-sm shadow-teal-500/30",
  },
] as const;

type IndustryCardModel = (typeof INDUSTRIES)[number];

function IndustryCard({ item, index }: { item: IndustryCardModel; index: number }) {
  const Icon = item.icon;
  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { delay: index * 0.06, duration: 0.5, ease: easeOut },
        },
      }}
      className="group flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] transition-[box-shadow] hover:shadow-md sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-white ${item.iconBg}`}
        >
          <Icon className="size-[22px]" strokeWidth={2} aria-hidden />
        </div>
        <a
          href="#pricing"
          className="shrink-0 text-slate-400 transition-colors hover:text-violet-600"
          aria-label={`${item.title} — learn more`}
        >
          <ArrowUpRight className="size-5" strokeWidth={2} aria-hidden />
        </a>
      </div>
      <h3 className="mt-4 text-lg font-bold text-[#0f172a]">{item.title}</h3>
      <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">{item.description}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {item.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium leading-none text-slate-600 sm:text-xs"
          >
            {tag}
          </span>
        ))}
      </div>
    </motion.article>
  );
}

export function IndustriesSection() {
  const row1 = INDUSTRIES.slice(0, 4);
  const row2 = INDUSTRIES.slice(4);

  return (
    <section id="industries" className="scroll-mt-24 bg-white px-4 py-24 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.65, ease: easeOut }}
        className="mx-auto max-w-3xl text-center"
      >
        <span className="inline-flex rounded-full border border-violet-200/90 bg-violet-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-violet-700 sm:text-xs">
          Built for your industry
        </span>
        <h2 className="mt-5 text-balance text-3xl font-bold tracking-tight text-[#0f172a] sm:text-4xl md:text-5xl">
          Whatever you collect, SmartDocs tracks it.
        </h2>
        <p className="mt-4 text-pretty text-base text-slate-600 sm:text-lg">
          Pre-built templates, compliance settings, and workflows for every regulated profession.
        </p>
      </motion.div>

      <div className="mx-auto mt-14 max-w-6xl space-y-6">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-40px" }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {row1.map((item, i) => (
            <IndustryCard key={item.title} item={item} index={i} />
          ))}
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-40px" }}
          className="mx-auto grid max-w-[52rem] gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {row2.map((item, i) => (
            <IndustryCard key={item.title} item={item} index={i} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}

export function ComplianceSection() {
  const items = [
    {
      icon: ShieldCheck,
      title: "Immutable audit log",
      body: "Tamper-evident history — who did what, when, on which document.",
    },
    {
      icon: Lock,
      title: "Malware-aware handling",
      body: "Scan pipeline blocks risky files before staff download.",
    },
    {
      icon: Layers,
      title: "Role-based access",
      body: "Admin, broker, operations — configurable matrix for your org.",
    },
    {
      icon: Trash2,
      title: "Recycle bin & retention",
      body: "Soft delete with restore windows; admin-only permanent purge.",
    },
  ];

  return (
    <section id="security" className="scroll-mt-24 px-4 py-24 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="Security"
        title="Built for compliance."
        subtitle="Audit trails, access control, file hygiene, and retention — core product, not plugins."
      />
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2"
      >
        {items.map((item, i) => (
          <motion.div
            key={item.title}
            variants={{
              hidden: { opacity: 0, y: 18 },
              visible: { opacity: 1, y: 0, transition: { delay: i * 0.07, ease: easeOut } },
            }}
            whileHover={{ scale: 1.02 }}
            className="rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-50/90 to-white p-8 shadow-lg"
          >
            <item.icon className="size-10 text-violet-600" aria-hidden />
            <h3 className="mt-4 text-lg font-bold text-[#1A1A1A]">{item.title}</h3>
            <p className="mt-2 text-sm text-slate-600">{item.body}</p>
          </motion.div>
        ))}
      </motion.div>
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="mx-auto mt-12 flex max-w-4xl flex-wrap justify-center gap-3"
      >
        {["Audit trail", "Encrypted uploads", "RBAC", "Soft delete", "SOC 2 ready posture"].map(
          (chip) => (
            <span
              key={chip}
              className="rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-900"
            >
              {chip}
            </span>
          ),
        )}
      </motion.div>
    </section>
  );
}

const TESTIMONIAL_CARDS = [
  {
    stat: "70%",
    statLabel: "Reduction in collection time",
    quote:
      "We cut document collection time from 5 days to 1.2 days. Our processors actually enjoy their jobs now.",
    name: "Sarah T.",
    role: "Mortgage Broker",
    company: "Peak Lending",
    initials: "ST",
    avatarClass: "bg-gradient-to-br from-violet-500 to-violet-700",
  },
  {
    stat: "40",
    statLabel: "New clients without extra hires",
    quote:
      "During tax season we onboarded 40 new clients without hiring extra staff. The auto-reminders are a game-changer.",
    name: "Mark R.",
    role: "CPA",
    company: "R&J Accounting",
    initials: "MR",
    avatarClass: "bg-gradient-to-br from-blue-500 to-indigo-600",
  },
  {
    stat: "30s",
    statLabel: "To export the audit log",
    quote:
      "ASIC asked for our document handling audit. We exported the log in 30 seconds. That alone paid for the year.",
    name: "Jennifer L.",
    role: "Compliance Manager",
    company: "First Finance",
    initials: "JL",
    avatarClass: "bg-gradient-to-br from-emerald-500 to-teal-600",
  },
] as const;

const TESTIMONIAL_STATS = [
  { value: "500+", label: "Regulated firms" },
  { value: "2M+", label: "Documents processed" },
  { value: "99.9%", label: "Uptime SLA" },
  { value: "4.9/5", label: "Average rating" },
] as const;

export function TestimonialsSection() {
  return (
    <section className="bg-[#F4F5F7] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.6, ease: easeOut }}
        className="mx-auto max-w-3xl text-center"
      >
        <span className="inline-flex rounded-full border border-violet-200/90 bg-violet-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-violet-700 sm:text-xs">
          Trusted by regulated firms
        </span>
        <h2 className="mt-5 text-balance text-3xl font-bold tracking-tight text-[#0f172a] sm:text-4xl md:text-5xl">
          500+ firms stopped chasing emails.
        </h2>
      </motion.div>

      <div className="mx-auto mt-14 grid max-w-6xl gap-8 lg:grid-cols-3 lg:gap-8">
        {TESTIMONIAL_CARDS.map((card, i) => (
          <motion.article
            key={card.name}
            initial={{ opacity: 0, y: 36, rotateX: 8 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true, amount: 0.25, margin: "0px 0px -10% 0px" }}
            transition={{
              type: "spring",
              stiffness: 120,
              damping: 22,
              mass: 0.85,
              delay: i * 0.11,
            }}
            whileHover={{
              y: -10,
              scale: 1.02,
              boxShadow: "0 28px 56px -16px rgba(15, 23, 42, 0.14)",
              transition: { type: "spring", stiffness: 380, damping: 26 },
            }}
            style={{ perspective: 1000, transformStyle: "preserve-3d" }}
            className="group relative rounded-[1.5rem] border border-slate-200/90 bg-white p-8 shadow-[0_4px_24px_rgba(15,23,42,0.06)] sm:p-10"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-4xl font-bold tabular-nums text-violet-600 sm:text-[2.75rem] sm:leading-none">
                  {card.stat}
                </p>
                <p className="mt-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                  {card.statLabel}
                </p>
              </div>
              <Quote
                className="size-10 shrink-0 text-violet-200 transition-colors duration-300 group-hover:text-violet-300"
                strokeWidth={1.25}
                aria-hidden
              />
            </div>
            <p className="mt-6 text-[15px] italic leading-relaxed text-[#1a1a1a] sm:text-base">
              &ldquo;{card.quote}&rdquo;
            </p>
            <div className="mt-8 flex items-center gap-3 border-t border-slate-100 pt-6">
              <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-md ${card.avatarClass}`}
              >
                {card.initials}
              </span>
              <div className="min-w-0">
                <p className="font-bold text-[#0f172a]">{card.name}</p>
                <p className="text-sm text-slate-500">
                  {card.role}, {card.company}
                </p>
              </div>
            </div>
          </motion.article>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.55, ease: easeOut }}
        className="mx-auto mt-16 max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          {TESTIMONIAL_STATS.map((row, i) => (
            <motion.div
              key={row.value}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.15 + i * 0.06, duration: 0.45, ease: easeOut }}
              className="flex flex-col items-center justify-center px-6 py-8 text-center lg:py-10"
            >
              <p className="text-2xl font-bold tabular-nums text-[#0f172a] sm:text-3xl">{row.value}</p>
              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{row.label}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </section>
  );
}

/** Effective monthly when choosing annual (20% off vs list monthly). */
const ANNUAL_OFF_PERCENT = 20;

const PLANS = [
  {
    name: "Starter",
    monthlyUsd: 49,
    blurb: "Small teams getting started",
    features: [
      "Structured document requests",
      "Secure OTP client portal",
      "Email reminders",
      "Audit log",
      "Up to 5 templates",
    ],
    cta: "Get started",
    featured: false,
  },
  {
    name: "Growth",
    monthlyUsd: 149,
    blurb: "Growing teams & complex workflows",
    features: [
      "Everything in Starter",
      "SMS + email reminders",
      "AI metadata extraction",
      "Analytics & exports",
      "Custom branding",
      "Priority support",
    ],
    cta: "Start free trial",
    featured: true,
  },
  {
    name: "Enterprise",
    monthlyUsd: null,
    blurb: "Large orgs & heavy compliance",
    features: [
      "Everything in Growth",
      "RBAC matrix editor",
      "SSO & API access",
      "Configurable retention",
      "Dedicated support + SLA",
    ],
    cta: "Talk to sales",
    featured: false,
  },
] as const;

function effectiveMonthlyUsd(monthly: number, cycle: "monthly" | "annual"): number {
  if (cycle === "monthly") return monthly;
  return Math.round(monthly * (1 - ANNUAL_OFF_PERCENT / 100));
}

export function PricingSection() {
  const [billingCycle, setBillingCycle] = React.useState<"monthly" | "annual">("monthly");

  return (
    <section id="pricing" className="scroll-mt-24 px-4 py-24 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="Pricing"
        title="Simple, transparent pricing."
        subtitle="All plans include unlimited internal users on fair-use terms — scale the work, not the seat math."
      />

      <div className="mx-auto mb-12 flex max-w-lg flex-col items-center gap-3">
        <p className="text-center text-sm text-slate-600">
          Customize your subscription for a seamless fit!
        </p>
        <div
          className="inline-flex w-full max-w-md rounded-full border border-slate-200/90 bg-white p-1 shadow-sm sm:w-auto"
          role="group"
          aria-label="Billing cycle"
        >
          <button
            type="button"
            onClick={() => setBillingCycle("monthly")}
            className={`flex-1 rounded-full px-6 py-2.5 text-sm font-semibold transition-colors sm:flex-none ${
              billingCycle === "monthly"
                ? "bg-gradient-to-r from-violet-600 to-violet-500 text-white shadow-md shadow-violet-500/25"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("annual")}
            className={`flex-1 rounded-full px-6 py-2.5 text-sm font-semibold transition-colors sm:flex-none ${
              billingCycle === "annual"
                ? "bg-gradient-to-r from-violet-600 to-violet-500 text-white shadow-md shadow-violet-500/25"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Annual (20% off)
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-3">
        {PLANS.map((plan, i) => {
          const isCustom = plan.monthlyUsd === null;
          const displayPrice = !isCustom
            ? effectiveMonthlyUsd(plan.monthlyUsd, billingCycle)
            : null;

          return (
          <motion.div
            key={plan.name}
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1, ease: easeOut }}
            whileHover={{
              scale: plan.featured ? 1.04 : 1.02,
              boxShadow: plan.featured
                ? "0 28px 56px -12px rgba(139, 92, 246, 0.35)"
                : "0 20px 40px -12px rgba(15, 23, 42, 0.12)",
            }}
            className={`relative flex flex-col rounded-3xl border p-8 backdrop-blur-md ${
              plan.featured
                ? "border-violet-400/60 bg-gradient-to-b from-violet-600 via-violet-600 to-fuchsia-600 text-white shadow-2xl shadow-violet-500/30"
                : "border-slate-200/90 bg-white/90 shadow-xl"
            }`}
          >
            {plan.featured ? (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-white px-4 py-1 text-xs font-bold text-violet-700 shadow-md">
                Most popular
              </span>
            ) : null}
            <h3 className={`text-lg font-bold ${plan.featured ? "text-white" : "text-[#1A1A1A]"}`}>
              {plan.name}
            </h3>
            <div className="mt-4">
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-bold tabular-nums">
                  {isCustom ? "Custom" : `$${displayPrice}`}
                </span>
                {!isCustom ? (
                  <span className={plan.featured ? "text-violet-100" : "text-slate-500"}>/mo</span>
                ) : null}
              </div>
              {!isCustom && billingCycle === "annual" ? (
                <p
                  className={`mt-1 text-xs font-medium ${
                    plan.featured ? "text-violet-200" : "text-slate-500"
                  }`}
                >
                  Billed annually · {ANNUAL_OFF_PERCENT}% off monthly rate
                </p>
              ) : !isCustom && billingCycle === "monthly" ? (
                <p className={`mt-1 text-xs ${plan.featured ? "text-violet-200/90" : "text-slate-400"}`}>
                  Pay month to month
                </p>
              ) : null}
            </div>
            <p className={`mt-2 text-sm ${plan.featured ? "text-violet-100" : "text-slate-600"}`}>
              {plan.blurb}
            </p>
            <ul className="mt-8 flex-1 space-y-3">
              {plan.features.map((f) => (
                <li key={f} className="flex gap-2 text-sm">
                  <Check
                    className={`mt-0.5 size-4 shrink-0 ${plan.featured ? "text-emerald-300" : "text-emerald-600"}`}
                    aria-hidden
                  />
                  <span className={plan.featured ? "text-white/95" : "text-slate-700"}>{f}</span>
                </li>
              ))}
            </ul>
            <motion.div className="mt-10" whileTap={{ scale: 0.98 }}>
              <Link
                href="/login"
                className={`flex w-full items-center justify-center rounded-xl py-3 text-center text-sm font-bold transition-colors ${
                  plan.featured
                    ? "bg-white text-violet-700 hover:bg-violet-50"
                    : "bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white hover:opacity-95"
                }`}
              >
                {plan.cta} →
              </Link>
            </motion.div>
          </motion.div>
          );
        })}
      </div>
      <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-slate-500">
        All plans include malware scanning posture, OTP portal, immutable audit events, and soft-delete recovery
        windows — as implemented in your deployment.
      </p>
    </section>
  );
}

export function FinalCtaSection() {
  return (
    <section className="px-4 pb-24 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-[#0f172a] px-8 py-16 text-center shadow-2xl sm:px-16"
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-violet-600/40 via-fuchsia-500/30 to-transparent" />
        <motion.div
          className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[120%] -translate-x-1/2 bg-gradient-to-r from-violet-500 to-fuchsia-500 opacity-90 blur-3xl"
          animate={{ opacity: [0.65, 0.85, 0.65] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="relative">
          <h2 className="text-balance text-3xl font-bold text-white sm:text-4xl">
            Ready to stop chasing documents?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-violet-100/90">
            Start your free trial. No credit card required — full workflow unlocked for evaluation.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}>
              <Link
                href="/login"
                className="inline-flex rounded-xl bg-white px-8 py-3.5 text-sm font-bold text-violet-700 shadow-lg"
              >
                Get started free →
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
              <a
                href="mailto:sales@smartdocs.local"
                className="inline-flex rounded-xl border border-white/30 px-8 py-3.5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/10"
              >
                Talk to sales
              </a>
            </motion.div>
          </div>
          <p className="mt-6 text-xs text-violet-200/80">
            No credit card · 14-day trial · Cancel anytime
          </p>
        </div>
      </motion.div>
    </section>
  );
}

function FooterIconFacebook(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden {...props}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FooterIconInstagram(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <path d="M17.5 6.5h.01" strokeLinecap="round" />
    </svg>
  );
}

function FooterIconYoutube(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden {...props}>
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m9.75 15.02 5.75-3.27-5.75-3.26v6.53z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FooterIconLinkedin(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden {...props}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

function FooterIconBehance(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden {...props}>
      <path d="M8.5 13.5A3.5 3.5 0 0 0 12 17v1a3.5 3.5 0 0 1-3.5 3.5H3V5h5a3.5 3.5 0 0 1 0 7zM8.5 8H3M15 8h5M15 12h3a3 3 0 0 1 0 6h-3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const FOOTER_SOCIAL = [
  { label: "Facebook", href: "#", Icon: FooterIconFacebook },
  { label: "Instagram", href: "#", Icon: FooterIconInstagram },
  { label: "YouTube", href: "#", Icon: FooterIconYoutube },
  { label: "LinkedIn", href: "#", Icon: FooterIconLinkedin },
  { label: "Website", href: "/landing", Icon: Globe },
  { label: "Behance", href: "#", Icon: FooterIconBehance },
] as const;

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-900">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm text-slate-600">{children}</ul>
    </div>
  );
}

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const isInternal = href.startsWith("/") || href.startsWith("#");
  const className =
    "transition-colors hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40 focus-visible:ring-offset-2 rounded-sm";

  if (href.startsWith("/") && !href.startsWith("/#")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200/90 bg-white">
      {/* Pre-footer CTA */}
      <div className="border-b border-slate-100 bg-gradient-to-b from-slate-50/90 via-white to-white">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.55, ease: easeOut }}
          className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6 lg:px-8 lg:py-16"
        >
          <h2 className="text-balance text-2xl font-bold tracking-tight text-[#0f172a] sm:text-3xl md:text-[2rem] md:leading-snug">
            Close deals faster—with every client document in one auditable flow.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-relaxed text-slate-600 sm:text-lg">
            Launch a branded portal in minutes. Clients upload once; your team reviews with clarity—not forwarded
            attachments.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-xl bg-[#7c3aed] px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 ring-1 ring-white/15 transition-colors hover:bg-[#6d28d9]"
              >
                Start free trial
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </motion.div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:border-violet-200 hover:bg-slate-50"
              onClick={() =>
                document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <Play className="size-4 shrink-0 fill-violet-600 text-violet-600" aria-hidden />
              Watch demo
            </motion.button>
          </div>
        </motion.div>
      </div>

      {/* Link columns */}
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Brand */}
          <div className="lg:col-span-3">
            <Link href="/landing" className="inline-flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white shadow-md shadow-violet-500/25">
                <FileStack className="size-[22px]" aria-hidden />
              </span>
              <span className="text-xl font-bold tracking-tight text-[#0f172a]">SmartDocs</span>
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-600">
              Document workflow and client portal for regulated, document-heavy teams—structured collection, OTP access,
              and proof when auditors ask.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              {FOOTER_SOCIAL.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  className="text-slate-700 transition-opacity hover:opacity-70"
                >
                  <Icon className="size-5 shrink-0" />
                </a>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:col-span-9 lg:grid-cols-4 xl:grid-cols-4">
            <FooterColumn title="Product">
              <li>
                <FooterLink href="/landing#features">Features</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#features">Client portal</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#how-it-works">Document workflow</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#features">AI extraction</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#features">Templates</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#security">Compliance &amp; audit</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#security">Team permissions</FooterLink>
              </li>
            </FooterColumn>

            <FooterColumn title="Solutions">
              <li>
                <FooterLink href="/landing#industries">Mortgage brokers</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#industries">Finance teams</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#industries">Accounting firms</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#industries">Legal firms</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#industries">Education &amp; institutions</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#security">Regulated workflows</FooterLink>
              </li>
            </FooterColumn>

            <FooterColumn title="Use cases">
              <li>
                <FooterLink href="/landing#how-it-works">Client onboarding</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#problem-solution">Document collection</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#security">Compliance documentation</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#industries">Loan processing</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#industries">Annual reviews</FooterLink>
              </li>
            </FooterColumn>

            <FooterColumn title="Compare">
              <li>
                <FooterLink href="/landing#problem-solution">SmartDocs vs email</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#features">SmartDocs vs Dropbox</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#features">SmartDocs vs CRM</FooterLink>
              </li>
            </FooterColumn>

            <FooterColumn title="Resources">
              <li>
                <FooterLink href="/blog">Blog</FooterLink>
              </li>
              <li>
                <FooterLink href="/guides">Guides</FooterLink>
              </li>
              <li>
                <FooterLink href="/case-studies">Case studies</FooterLink>
              </li>
              <li>
                <FooterLink href="/docs">Documentation</FooterLink>
              </li>
              <li>
                <FooterLink href="/faq">FAQ</FooterLink>
              </li>
            </FooterColumn>

            <FooterColumn title="Company">
              <li>
                <FooterLink href="/landing#problem-solution">About</FooterLink>
              </li>
              <li>
                <FooterLink href="/careers">Careers</FooterLink>
              </li>
              <li>
                <FooterLink href="mailto:sales@smartdocs.local">Contact</FooterLink>
              </li>
              <li>
                <FooterLink href="mailto:support@smartdocs.local">Support</FooterLink>
              </li>
            </FooterColumn>

            <FooterColumn title="Legal">
              <li>
                <FooterLink href="/privacy">Privacy policy</FooterLink>
              </li>
              <li>
                <FooterLink href="/terms">Terms of service</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#security">GDPR</FooterLink>
              </li>
              <li>
                <FooterLink href="/landing#security">Security</FooterLink>
              </li>
            </FooterColumn>
          </div>
        </div>
      </div>

      {/* Trust strip */}
      <div className="border-t border-slate-100 bg-slate-50/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
          <p className="text-center text-sm font-semibold text-slate-700 sm:text-left">
            Trusted by 500+ businesses worldwide
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:justify-end">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
              <ShieldCheck className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
              SOC 2-ready posture
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
              <Lock className="size-3.5 shrink-0 text-violet-600" aria-hidden />
              Encryption in transit &amp; at rest
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
              <Shield className="size-3.5 shrink-0 text-slate-700" aria-hidden />
              Compliance-ready audit trails
            </span>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 text-center sm:px-6 lg:px-8">
          <p className="text-sm font-medium text-slate-700">
            One portal for client documents—structured workflows your regulators can trust.
          </p>
          <p className="mt-4 text-xs text-slate-500">
            © {new Date().getFullYear()} SmartDocs. Document workflow and client portal platform for regulated teams.
          </p>
        </div>
      </div>
    </footer>
  );
}
