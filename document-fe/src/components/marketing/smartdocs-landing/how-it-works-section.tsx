"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, FileText, Link2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { easeOut } from "./motion-variants";

const HOW_IT_WORKS_STEPS = [
  {
    title: "Create a request",
    body: "Build a checklist from a template or scratch. Set a due date and assign it.",
    circleClass: "bg-gradient-to-br from-violet-600 to-fuchsia-500",
    inactiveShadow: "shadow-md shadow-violet-500/15",
    activeShadow: "shadow-xl shadow-violet-500/35 ring-2 ring-violet-400/45",
  },
  {
    title: "Client receives portal link",
    body: "OTP-secured. No login required. Works on any device.",
    circleClass: "bg-gradient-to-br from-teal-400 to-emerald-600",
    inactiveShadow: "shadow-md shadow-teal-500/15",
    activeShadow: "shadow-xl shadow-teal-500/35 ring-2 ring-teal-400/45",
  },
  {
    title: "Client uploads documents",
    body: "Files upload directly. Automated reminders if they go quiet.",
    circleClass: "bg-gradient-to-br from-blue-500 to-indigo-600",
    inactiveShadow: "shadow-md shadow-blue-500/15",
    activeShadow: "shadow-xl shadow-blue-500/35 ring-2 ring-blue-400/45",
  },
  {
    title: "AI extracts & staff reviews",
    body: "Documents scanned for malware. AI extracts fields. Staff approve or request changes.",
    circleClass: "bg-gradient-to-br from-orange-400 to-amber-500",
    inactiveShadow: "shadow-md shadow-orange-400/15",
    activeShadow: "shadow-xl shadow-orange-400/35 ring-2 ring-amber-400/45",
  },
  {
    title: "Completed with audit trail",
    body: "Every action logged. Immutable. Compliance-ready.",
    circleClass: "bg-gradient-to-br from-violet-600 to-purple-700",
    inactiveShadow: "shadow-md shadow-violet-500/15",
    activeShadow: "shadow-xl shadow-violet-500/40 ring-2 ring-violet-400/50",
  },
] as const;

const STEP_COUNT = HOW_IT_WORKS_STEPS.length;
const LOOP_INTERVAL_MS = 2600;
const STAGGER_DELAY_S = 0.18;
const ENTRANCE_DURATION_S = 0.42;

/** Dot center along connector: matches 5-column grid (8% inset, 84% span). */
function connectorDotLeftPct(step: number): string {
  const t = (step + 0.5) / STEP_COUNT;
  return `${8 + t * 84}%`;
}

function StepMicroVisual({
  index,
  isActive,
  reduceMotion,
}: {
  index: number;
  isActive: boolean;
  reduceMotion: boolean;
}) {
  const [replay, setReplay] = React.useState(0);
  React.useEffect(() => {
    if (isActive) setReplay((k) => k + 1);
  }, [isActive]);

  const dim = !isActive;
  const fast = reduceMotion;

  // --- Step 1: checklist ---
  if (index === 0) {
    const rows = [
      { label: "Loan template", short: true },
      { label: "ID & statements", short: false },
      { label: "Due date set", short: true },
    ];
    return (
      <div
        className="mx-auto flex h-14 w-full max-w-[158px] flex-col justify-center gap-1"
        aria-hidden
      >
        {rows.map((row, i) => (
          <div key={`${replay}-${i}`} className="flex items-center gap-2">
            <motion.span
              className="flex size-4 shrink-0 items-center justify-center rounded border border-slate-200 bg-white"
              initial={false}
              animate={{
                opacity: dim ? 0.45 : 1,
                scale: isActive && !dim && !fast ? [1, 1.08, 1] : 1,
              }}
              transition={{
                delay: isActive && !fast ? i * 0.11 : 0,
                duration: 0.35,
              }}
            >
              <motion.span
                initial={{ scale: 0 }}
                animate={{
                  scale: isActive && !dim && !fast ? 1 : isActive && fast ? 1 : 0,
                  opacity: isActive ? 1 : 0,
                }}
                transition={{ delay: isActive && !fast ? 0.2 + i * 0.12 : 0, type: "spring", stiffness: 500, damping: 22 }}
              >
                <Check className="size-3 text-violet-600" strokeWidth={3} />
              </motion.span>
            </motion.span>
            <motion.span
              className="h-2 rounded bg-slate-200"
              initial={false}
              animate={{
                opacity: dim ? 0.4 : 1,
                scaleX: isActive && !fast ? [0.85, 1] : 1,
              }}
              transition={{ delay: isActive && !fast ? i * 0.11 : 0, duration: 0.3 }}
              style={{ width: row.short ? "72%" : "92%", transformOrigin: "left center" }}
            />
          </div>
        ))}
      </div>
    );
  }

  // --- Step 2: portal link bubble ---
  if (index === 1) {
    return (
      <div className="flex h-14 items-center justify-center" aria-hidden>
        <motion.div
          key={replay}
          initial={false}
          animate={{
            scale: isActive && !fast ? [0.92, 1] : dim ? 0.94 : 1,
            opacity: dim ? 0.5 : 1,
            boxShadow: isActive
              ? "0 8px 24px rgba(20, 184, 166, 0.25)"
              : "0 2px 8px rgba(15, 23, 42, 0.06)",
          }}
          transition={{ duration: fast ? 0.2 : 0.45, ease: easeOut }}
          className="flex items-center gap-2 rounded-xl border border-teal-200/80 bg-gradient-to-r from-teal-50 to-emerald-50 px-3 py-2"
        >
          <Link2 className="size-3.5 shrink-0 text-teal-600" />
          <span className="text-[10px] font-semibold leading-none text-teal-900">Open portal</span>
        </motion.div>
      </div>
    );
  }

  // --- Step 3: upload + progress ---
  if (index === 2) {
    return (
      <div className="flex h-14 flex-col justify-center gap-2 px-1" aria-hidden>
        <div className="flex items-center gap-2">
          <FileText className="size-4 shrink-0 text-blue-600 opacity-80" />
          <motion.div
            key={replay}
            className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"
            initial={false}
          >
            <motion.div
              key={replay}
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
              initial={{ scaleX: 0.08 }}
              animate={{
                scaleX: isActive ? 1 : 0.12,
              }}
              style={{ transformOrigin: "left center" }}
              transition={{
                duration: isActive && !fast ? 1.15 : 0.25,
                ease: easeOut,
                delay: isActive && !fast ? 0.05 : 0,
              }}
            />
          </motion.div>
        </div>
        <motion.p
          className="text-center text-[9px] font-medium text-slate-500"
          animate={{ opacity: dim ? 0.45 : 0.85 }}
        >
          Uploading…
        </motion.p>
      </div>
    );
  }

  // --- Step 4: scan + fields ---
  if (index === 3) {
    return (
      <div className="relative mx-auto h-14 w-full max-w-[150px] px-1" aria-hidden>
        <div className="relative h-10 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <motion.div
            className="absolute left-2 top-2 h-2 w-[45%] rounded bg-slate-100"
            animate={{ opacity: dim ? 0.5 : 1 }}
          />
          <motion.div
            className="absolute left-2 top-5 h-2 w-[60%] rounded bg-slate-100"
            animate={{ opacity: dim ? 0.5 : 1 }}
          />
          <motion.div
            key={`scan-${replay}`}
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-b from-violet-400/90 to-transparent"
            initial={{ y: -2 }}
            animate={
              isActive && !fast
                ? { y: [0, 32, 0] }
                : { y: isActive && fast ? 16 : 14 }
            }
            transition={
              isActive && !fast
                ? { duration: 1.6, ease: easeOut, times: [0, 0.55, 1] }
                : { duration: 0.2 }
            }
          />
          <motion.span
            className="absolute bottom-1.5 right-2 rounded px-1 py-0.5 text-[8px] font-bold text-amber-700"
            animate={{
              opacity: isActive && !dim ? [0, 1, 1, 0] : 0.25,
              scale: isActive && !dim && !fast ? [0.9, 1] : 1,
            }}
            transition={{ duration: 1.4, times: [0, 0.15, 0.7, 1] }}
            style={{ background: "rgba(251, 191, 36, 0.25)" }}
          >
            Income
          </motion.span>
        </div>
      </div>
    );
  }

  // --- Step 5: complete ---
  return (
    <div className="flex h-14 items-center justify-center" aria-hidden>
      <motion.div
        key={replay}
        className="relative flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 shadow-lg shadow-teal-500/30"
        animate={
          isActive && !fast
            ? { scale: [1, 1.08, 1], boxShadow: ["0 8px 20px rgba(20,184,166,0.25)", "0 12px 28px rgba(16,185,129,0.45)", "0 8px 20px rgba(20,184,166,0.25)"] }
            : { scale: dim ? 0.95 : 1, opacity: dim ? 0.55 : 1 }
        }
        transition={{ duration: 0.85, ease: easeOut }}
      >
        <Check className="size-5 text-white" strokeWidth={3} />
        {isActive && !fast ? (
          <motion.span
            className="absolute inset-0 rounded-full border-2 border-emerald-300/60"
            initial={{ scale: 1, opacity: 0.6 }}
            animate={{ scale: 1.35, opacity: 0 }}
            transition={{ duration: 1.1, repeat: 1, ease: "easeOut" }}
          />
        ) : null}
      </motion.div>
    </div>
  );
}

function TimelineStepBlock({
  step,
  index,
  isActive,
  reduceMotion,
  layout,
}: {
  step: (typeof HOW_IT_WORKS_STEPS)[number];
  index: number;
  isActive: boolean;
  reduceMotion: boolean;
  layout: "horizontal" | "vertical";
}) {
  const inactiveOpacity = 0.68;
  const contentOpacity = isActive ? 1 : inactiveOpacity;

  if (layout === "vertical") {
    return (
      <div className="relative flex w-full gap-4">
        <div className="flex shrink-0 flex-col items-center">
          <motion.div
            animate={{
              scale: isActive && !reduceMotion ? 1.06 : 1,
              opacity: contentOpacity,
            }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className={`relative z-[1] flex size-14 items-center justify-center rounded-full text-lg font-bold text-white will-change-transform ${step.circleClass} ${isActive ? step.activeShadow : step.inactiveShadow}`}
          >
            {index + 1}
          </motion.div>
        </div>
        <div className="min-w-0 flex-1 pb-2 pt-0.5">
          <motion.div
            animate={{ opacity: contentOpacity }}
            transition={{ duration: 0.35 }}
            className="mx-auto mb-3 max-w-[220px]"
          >
            <StepMicroVisual index={index} isActive={isActive} reduceMotion={reduceMotion} />
          </motion.div>
          <motion.h3
            className="text-lg font-bold text-[#0f172a]"
            animate={{ opacity: contentOpacity }}
            transition={{ duration: 0.35 }}
          >
            {step.title}
          </motion.h3>
          <motion.p
            className="mt-2 text-sm leading-relaxed text-slate-600"
            animate={{ opacity: contentOpacity }}
            transition={{ duration: 0.35 }}
          >
            {step.body}
          </motion.p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center px-1 text-center">
      <motion.div
        animate={{
          scale: isActive && !reduceMotion ? 1.05 : 1,
          opacity: contentOpacity,
        }}
        transition={{ type: "spring", stiffness: 400, damping: 26 }}
        className={`relative z-[1] mb-3 flex size-16 items-center justify-center rounded-full text-lg font-bold text-white will-change-transform ${step.circleClass} ${isActive ? step.activeShadow : step.inactiveShadow}`}
      >
        {index + 1}
      </motion.div>
      <div className="mx-auto mb-3 h-14 w-full max-w-[170px]">
        <StepMicroVisual index={index} isActive={isActive} reduceMotion={reduceMotion} />
      </div>
      <motion.h3
        className="text-sm font-bold leading-snug text-[#0f172a] xl:text-[15px]"
        animate={{ opacity: contentOpacity }}
        transition={{ duration: 0.35 }}
      >
        {step.title}
      </motion.h3>
      <motion.p
        className="mt-3 text-xs leading-relaxed text-slate-600 xl:text-[13px]"
        animate={{ opacity: contentOpacity }}
        transition={{ duration: 0.35 }}
      >
        {step.body}
      </motion.p>
    </div>
  );
}

export function HowItWorksSection() {
  const reduceMotion = useReducedMotion() ?? false;
  const workflowRef = React.useRef<HTMLDivElement>(null);
  const isWorkflowInView = useInView(workflowRef, { amount: 0.15, margin: "0px 0px -12% 0px" });
  const [activeStep, setActiveStep] = React.useState(0);
  const [pauseLoop, setPauseLoop] = React.useState(false);

  React.useEffect(() => {
    if (reduceMotion) return;
    if (!isWorkflowInView || pauseLoop) return;
    const id = window.setInterval(() => {
      setActiveStep((s) => (s + 1) % STEP_COUNT);
    }, LOOP_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, isWorkflowInView, pauseLoop]);

  const handlePointerEnter = React.useCallback(() => setPauseLoop(true), []);
  const handlePointerLeave = React.useCallback(() => setPauseLoop(false), []);

  const entranceTransition = (i: number) => ({
    duration: ENTRANCE_DURATION_S,
    delay: reduceMotion ? i * 0.08 : i * STAGGER_DELAY_S,
    ease: easeOut,
  });

  return (
    <section
      id="how-it-works"
      className="relative scroll-mt-24 overflow-hidden bg-gradient-to-b from-violet-50/45 via-white to-white px-4 py-20 sm:px-6 sm:py-24 lg:px-8 lg:py-28"
    >
      <motion.div
        initial={{ opacity: 0, y: 22 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: reduceMotion ? 0.35 : 0.55, ease: easeOut }}
        className="mx-auto max-w-4xl text-center"
      >
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-600">How it works</p>
        <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-[#0f172a] sm:text-4xl md:text-[2.65rem] md:leading-tight">
          From request to approved file in minutes, not days.
        </h2>
        <p className="mt-4 text-pretty text-base text-slate-600 sm:text-lg">
          A workflow your whole team — and your clients — will actually follow.
        </p>
      </motion.div>

      {/* Timeline: ref wraps mobile + desktop so useInView works at every breakpoint */}
      <div
        ref={workflowRef}
        className="relative mx-auto mt-14 max-w-7xl lg:mt-16"
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
      >
      {/* Mobile / tablet: vertical timeline */}
      <div className="relative mx-auto max-w-lg space-y-8 lg:hidden">
        {HOW_IT_WORKS_STEPS.map((step, i) => (
          <motion.div
            key={step.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-24px" }}
            transition={entranceTransition(i)}
            className="relative"
          >
            {i < STEP_COUNT - 1 ? (
              <motion.div
                className="absolute left-7 top-[4.5rem] bottom-[-1.75rem] w-px origin-top border-l border-dashed border-violet-200"
                aria-hidden
                initial={{ scaleY: reduceMotion ? 1 : 0, opacity: reduceMotion ? 1 : 0 }}
                whileInView={{ scaleY: 1, opacity: 1 }}
                viewport={{ once: true }}
                transition={{
                  delay: reduceMotion ? 0 : 0.1 + i * 0.06,
                  duration: reduceMotion ? 0.2 : 0.45,
                  ease: easeOut,
                }}
              />
            ) : null}
            <TimelineStepBlock
              step={step}
              index={i}
              isActive={reduceMotion ? true : activeStep === i}
              reduceMotion={reduceMotion}
              layout="vertical"
            />
          </motion.div>
        ))}
      </div>

      {/* Desktop */}
      <div className="relative mx-auto hidden max-w-7xl px-2 lg:block">
          {/* Connector track + pulse synced to active step */}
          <div className="pointer-events-none absolute left-[8%] top-8 z-0 w-[84%]" aria-hidden>
            <motion.div
              className="h-0 origin-left border-t-2 border-dashed border-violet-200/90"
              initial={{ scaleX: reduceMotion ? 1 : 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{
                duration: reduceMotion ? 0 : 0.95,
                ease: easeOut,
                delay: reduceMotion ? 0 : 0.1,
              }}
            />
            {/* Segment emphasis under active step */}
            <div className="absolute left-0 top-0 flex h-0.5 w-full -translate-y-[3px] gap-0 px-[1%]">
              {HOW_IT_WORKS_STEPS.map((_, i) => (
                <motion.div
                  key={i}
                  className="h-full flex-1 rounded-full bg-transparent"
                  animate={{
                    opacity: reduceMotion ? 0 : activeStep === i ? 0.95 : 0.12,
                    scaleY: reduceMotion ? 1 : activeStep === i ? 2.2 : 1,
                  }}
                  transition={{ duration: 0.35, ease: easeOut }}
                  style={{
                    background:
                      activeStep === i && !reduceMotion
                        ? "linear-gradient(90deg, transparent, rgba(139, 92, 246, 0.55), transparent)"
                        : "rgba(226, 232, 240, 0.35)",
                  }}
                />
              ))}
            </div>
            {!reduceMotion ? (
              <motion.div
                className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500 shadow-[0_0_14px_rgba(139,92,246,0.85)]"
                animate={{ left: connectorDotLeftPct(activeStep) }}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              />
            ) : null}
          </div>

          <div className="relative z-[1] grid grid-cols-5 gap-3 xl:gap-4">
            {HOW_IT_WORKS_STEPS.map((step, i) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={entranceTransition(i)}
              >
                <TimelineStepBlock
                  step={step}
                  index={i}
                  isActive={reduceMotion ? true : activeStep === i}
                  reduceMotion={reduceMotion}
                  layout="horizontal"
                />
              </motion.div>
            ))}
          </div>
      </div>

      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: reduceMotion ? 0.05 : 0.15, duration: 0.45, ease: easeOut }}
        className="mx-auto mt-14 flex justify-center sm:mt-16 lg:mt-20"
      >
        <motion.div whileHover={{ scale: reduceMotion ? 1 : 1.04 }} whileTap={{ scale: 0.98 }}>
          <Link
            href="#pricing"
            className="group relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/35 ring-1 ring-white/15 transition-[box-shadow] duration-300 hover:shadow-xl hover:shadow-violet-500/45"
          >
            <span className="relative z-[1]">See it in action — Start free</span>
            <ArrowRight
              className="relative z-[1] size-4 transition-transform duration-300 ease-out group-hover:translate-x-1"
              aria-hidden
            />
          </Link>
        </motion.div>
      </motion.div>
    </section>
  );
}
